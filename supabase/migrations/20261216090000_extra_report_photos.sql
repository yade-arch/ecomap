-- The report wizard offers 2 extra photos. They are attached after the report is saved, by its
-- reporter, and kept as 'evidence' so the first 'report' photo stays the cleanup "before" photo.
-- Extra photos are not AI-checked.

create or replace function public.add_report_photos(p_report_id uuid, p_paths text[])
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  r public.pollution_reports;
  v_count integer := coalesce(cardinality(p_paths), 0);
  v_path text;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  -- the row lock keeps parallel calls from passing the two-photo limit together
  select * into r from public.pollution_reports pr where pr.id = p_report_id for update;
  if not found or r.reporter_id is distinct from v_uid then
    return jsonb_build_object('status', 'report_not_found');
  end if;
  -- only while the report is being sent, not to swap pictures into it later
  if r.report_status not in ('active', 'pending_review') or r.created_at < now() - interval '1 hour' then
    return jsonb_build_object('status', 'report_not_open');
  end if;
  if v_count < 1
     or v_count + (select count(*) from public.pollution_photos ph
                   where ph.report_id = p_report_id and ph.kind = 'evidence') > 2 then
    return jsonb_build_object('status', 'too_many_photos');
  end if;

  -- check every path before saving any
  foreach v_path in array p_paths loop
    if v_path is null
       or v_path !~ ('^' || v_uid::text || '/[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$') then
      return jsonb_build_object('status', 'invalid_photo');
    end if;
    if not exists (select 1 from storage.objects o where o.bucket_id = 'report-photos' and o.name = v_path) then
      return jsonb_build_object('status', 'photo_missing');
    end if;
    if exists (select 1 from public.pollution_photos ph
               where ph.bucket = 'report-photos' and ph.path = v_path) then
      return jsonb_build_object('status', 'photo_already_used');
    end if;
  end loop;
  if (select count(distinct x) from unnest(p_paths) x) <> v_count then
    return jsonb_build_object('status', 'photo_already_used');
  end if;

  insert into public.pollution_photos (report_id, uploader_id, kind, bucket, path)
  select p_report_id, v_uid, 'evidence', 'report-photos', x from unnest(p_paths) x;

  return jsonb_build_object('status', 'saved', 'saved', v_count);
end;
$$;

revoke execute on function public.add_report_photos(uuid, text[]) from public, anon;
grant execute on function public.add_report_photos(uuid, text[]) to authenticated, service_role;
