-- Photos are AI-checked as soon as they are taken (server action "check_photo"), main and extra ones.
-- The answer is kept here, so sending the report does not ask the AI a second time, and so a modified
-- app cannot attach an extra photo the check has refused. Only the server function touches this table.

create table if not exists public.photo_checks (
  path text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  /** the AI's answer; null while running or when the AI could not be reached */
  analysis jsonb,
  attempts integer not null default 1,
  created_at timestamptz not null default now()
);
create index if not exists photo_checks_user_created on public.photo_checks (user_id, created_at);
alter table public.photo_checks enable row level security;
revoke all on public.photo_checks from anon, authenticated;
grant select, insert, update, delete on public.photo_checks to service_role;

insert into public.app_config (key, value, description) values
  ('limits.photo_checks_per_day', '60', 'Maximum photo checks (retries included) one user can start in 24 hours')
on conflict (key) do nothing;

-- Claims one AI request for this photo. Returns the stored answer if there already is one.
create or replace function public.start_photo_check(p_user uuid, p_path text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_limit integer := private.config_num('limits.photo_checks_per_day', 60)::integer;
  v_row public.photo_checks;
  v_used integer;
begin
  if p_user is null or not exists (select 1 from public.profiles p where p.id = p_user) then
    return jsonb_build_object('status', 'profile_missing');
  end if;
  if private.is_banned(p_user) then
    return jsonb_build_object('status', 'banned');
  end if;
  if p_path is null or p_path !~ ('^' || p_user::text || '/[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$') then
    return jsonb_build_object('status', 'invalid_photo');
  end if;
  -- one claim per user at a time, so parallel requests cannot pass the limit together
  perform pg_advisory_xact_lock(hashtext('photo_check:' || p_user::text));
  select * into v_row from public.photo_checks c where c.path = p_path;
  if v_row.analysis is not null then
    return jsonb_build_object('status', 'done', 'analysis', v_row.analysis);
  end if;
  select coalesce(sum(c.attempts), 0) into v_used
  from public.photo_checks c
  where c.user_id = p_user and c.created_at > now() - interval '24 hours';
  if v_used >= v_limit then
    return jsonb_build_object('status', 'rate_limited', 'limit', v_limit);
  end if;
  insert into public.photo_checks (path, user_id) values (p_path, p_user)
  on conflict (path) do update set attempts = public.photo_checks.attempts + 1;
  return jsonb_build_object('status', 'ok');
end;
$$;

-- Stores the AI's answer (if any) and says what it means, with the same thresholds as submit_report.
create or replace function public.finish_photo_check(p_user uuid, p_path text, p_analysis jsonb)
returns text
language plpgsql security definer set search_path = ''
as $$
begin
  if p_analysis is not null then
    update public.photo_checks set analysis = p_analysis where path = p_path and user_id = p_user;
  end if;
  return private.decide_report(p_analysis);
end;
$$;

revoke execute on function public.start_photo_check(uuid, text) from public, anon, authenticated;
revoke execute on function public.finish_photo_check(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.start_photo_check(uuid, text) to service_role;
grant execute on function public.finish_photo_check(uuid, text, jsonb) to service_role;

-- Same as before (20261216090000), plus: on pollution reports a photo the check refused is not attached.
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
    if r.issue_group = 'environment' and exists (
         select 1 from public.photo_checks c
         where c.path = v_path and c.analysis is not null
           and private.decide_report(c.analysis) in ('not_pollution', 'unclear')) then
      return jsonb_build_object('status', 'not_pollution');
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
