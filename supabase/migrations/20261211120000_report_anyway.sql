-- "Yine de bildir" / "Report anyway": a second pollution can be reported at a spot that already has
-- an open report. It goes to a moderator first, so the same spot cannot be used to collect points.

drop function public.submit_issue(text, double precision, double precision, text, text, text, text, text, text, text);
drop function public.submit_report(uuid, text, integer, text, double precision, double precision, text, text, text, text, text, jsonb);
drop function public.report_precheck(uuid, double precision, double precision);

create or replace function public.report_precheck(
  p_user uuid, p_latitude double precision, p_longitude double precision,
  p_force boolean default false)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_limit integer := private.config_num('limits.reports_per_day', 20)::integer;
  v_radius numeric := private.config_num('duplicates.radius_m', 25);
  v_count integer;
  v_dup uuid;
  v_dlat double precision;
  v_dlng double precision;
begin
  if p_user is null or not exists (select 1 from public.profiles p where p.id = p_user) then
    return jsonb_build_object('status', 'profile_missing');
  end if;
  if private.is_banned(p_user) then
    return jsonb_build_object('status', 'banned');
  end if;
  if not private.has_role(p_user, 'observer') then
    return jsonb_build_object('status', 'observer_role_required');
  end if;
  if p_latitude is null or p_longitude is null
     or p_latitude not between -90 and 90 or p_longitude not between -180 and 180
     or (p_latitude = 0 and p_longitude = 0) then
    return jsonb_build_object('status', 'invalid_location');
  end if;

  select count(*) into v_count
  from public.pollution_reports r
  where r.reporter_id = p_user and r.created_at > now() - interval '24 hours';
  if v_count >= v_limit then
    return jsonb_build_object('status', 'rate_limited', 'limit', v_limit);
  end if;

  v_dlat := v_radius / 111320.0;
  v_dlng := v_radius / (111320.0 * greatest(cos(radians(p_latitude)), 0.01));
  select r.id into v_dup
  from public.pollution_reports r
  where r.report_status in ('pending_review', 'active', 'cleanup_in_progress', 'pending_verification')
    and r.latitude between p_latitude - v_dlat and p_latitude + v_dlat
    and r.longitude between p_longitude - v_dlng and p_longitude + v_dlng
    and private.distance_m(r.latitude, r.longitude, p_latitude, p_longitude) <= v_radius
  order by private.distance_m(r.latitude, r.longitude, p_latitude, p_longitude)
  limit 1;
  if v_dup is not null then
    -- "Report anyway": allowed, but submit_report sends it to a moderator.
    if p_force then
      return jsonb_build_object('status', 'ok', 'duplicate_of', v_dup);
    end if;
    return jsonb_build_object('status', 'duplicate', 'report_id', v_dup);
  end if;

  return jsonb_build_object('status', 'ok');
end;
$$;

create or replace function public.submit_report(
  p_reporter uuid,
  p_photo_path text,
  p_photo_bytes integer,
  p_photo_mime text,
  p_latitude double precision,
  p_longitude double precision,
  p_address text,
  p_city text,
  p_country text,
  p_description text,
  p_user_severity text,
  p_ai jsonb,
  p_force boolean default false)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_pre jsonb;
  v_decision text;
  v_user_sev public.severity_level := private.safe_severity(p_user_severity);
  v_ai_sev public.severity_level;
  v_cat public.pollution_category;
  v_conf numeric;
  v_status public.report_status;
  v_ai_status public.ai_analysis_status;
  v_hazard boolean := false;
  v_muni uuid;
  v_city text := private.clean_text(p_city, 80);
  v_report public.pollution_reports;
  v_points integer := 0;
begin
  v_pre := public.report_precheck(p_reporter, p_latitude, p_longitude, p_force);
  if v_pre ->> 'status' <> 'ok' then
    return v_pre;
  end if;

  -- The photo must sit in the reporter's own folder and must not have been used before.
  if p_photo_path is null
     or p_photo_path !~ ('^' || p_reporter::text || '/[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$') then
    return jsonb_build_object('status', 'invalid_photo');
  end if;
  if exists (select 1 from public.pollution_photos ph
             where ph.bucket = 'report-photos' and ph.path = p_photo_path) then
    return jsonb_build_object('status', 'photo_already_used');
  end if;

  v_decision := private.decide_report(p_ai);
  if v_decision in ('unclear', 'not_pollution') then
    return jsonb_build_object('status', v_decision,
                              'reason', left(coalesce(p_ai ->> 'summary', ''), 300));
  end if;

  if v_decision = 'unavailable' then
    if v_user_sev is null then
      return jsonb_build_object('status', 'needs_severity');
    end if;
    v_status := 'active';
    v_ai_status := 'unavailable';
  else
    v_ai_sev := coalesce(private.safe_severity(p_ai ->> 'severity'), 'low');
    v_cat := private.safe_category(p_ai ->> 'category');
    v_conf := least(1, greatest(0, coalesce(private.safe_num(p_ai ->> 'confidence'), 0)));
    v_hazard := coalesce(p_ai ->> 'hazardous', 'false') = 'true' or v_cat = 'hazardous';
    if v_decision = 'accept' then
      v_status := 'active';
      v_ai_status := 'completed';
    else
      v_status := 'pending_review';
      v_ai_status := 'needs_review';
    end if;
  end if;

  -- A second report at the same spot earns nothing until a moderator approves it.
  if v_pre ? 'duplicate_of' then
    v_status := 'pending_review';
  end if;

  if v_city is not null then
    select m.id into v_muni
    from public.municipalities m
    where lower(m.city) = lower(v_city)
    order by m.created_at
    limit 1;
  end if;

  perform private.set_actor(p_reporter, 'report_created');

  insert into public.pollution_reports (
    reporter_id, photo_path, latitude, longitude, address, country, city, municipality_id,
    description, user_severity, ai_category, ai_severity, ai_confidence, ai_analysis_status,
    ai_summary, ai_model, ai_analyzed_at, is_hazardous, report_status)
  values (
    p_reporter, p_photo_path, p_latitude, p_longitude,
    private.clean_text(p_address, 300), private.clean_text(p_country, 60), v_city, v_muni,
    private.clean_text(p_description, 500), v_user_sev, v_cat, v_ai_sev, v_conf, v_ai_status,
    case when p_ai is null then null else private.clean_text(p_ai ->> 'summary', 500) end,
    case when p_ai is null then null else private.clean_text(p_ai ->> 'model', 80) end,
    case when v_decision = 'unavailable' then null else now() end,
    v_hazard, v_status)
  returning * into v_report;

  insert into public.pollution_photos (report_id, uploader_id, kind, bucket, path, bytes, mime_type)
  values (v_report.id, p_reporter, 'report', 'report-photos', p_photo_path,
          case when p_photo_bytes > 0 then p_photo_bytes end,
          case when p_photo_mime in ('image/jpeg', 'image/png', 'image/webp') then p_photo_mime end);

  if v_status = 'active' then
    v_points := private.points_for('report', v_report.severity);
    if private.award_points(p_reporter, 'report_reward', v_points, v_report.id, null, 'report_accepted') is null then
      v_points := 0;
    end if;
  end if;

  return jsonb_build_object(
    'status', case when v_status = 'active' then 'created' else 'pending_review' end,
    'report_id', v_report.id,
    'points', v_points,
    'severity', v_report.severity,
    'category', v_report.ai_category,
    'hazardous', v_report.is_hazardous,
    'ai_used', v_decision <> 'unavailable');
end;
$$;

create or replace function public.submit_issue(
  p_photo_path text, p_latitude double precision, p_longitude double precision,
  p_address text, p_city text, p_country text, p_description text,
  p_user_severity text, p_issue_group text, p_issue_type text,
  p_force boolean default false)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_result jsonb;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_issue_group not in ('park_nature', 'infrastructure', 'disaster') then
    raise exception 'invalid_category' using errcode = 'P0001';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'report-photos' and o.name = p_photo_path) then
    return jsonb_build_object('status', 'photo_missing');
  end if;
  v_result := public.submit_report(v_uid, p_photo_path, null, 'image/jpeg', p_latitude, p_longitude,
    p_address, p_city, p_country, p_description, p_user_severity, null, p_force);
  if v_result ? 'report_id' and v_result ->> 'status' in ('created', 'pending_review') then
    update public.pollution_reports r set
      issue_group = p_issue_group::public.issue_group,
      issue_type = nullif(p_issue_type, ''),
      ai_analysis_status = 'failed'   -- not applicable: keeps the pollution re-check away
    where r.id = (v_result ->> 'report_id')::uuid;
  end if;
  return v_result;
end;
$$;

-- New functions are executable by everyone by default: close that again.
revoke execute on function public.report_precheck(uuid, double precision, double precision, boolean) from public, anon, authenticated;
revoke execute on function public.submit_report(uuid, text, integer, text, double precision, double precision, text, text, text, text, text, jsonb, boolean) from public, anon, authenticated;
revoke execute on function public.submit_issue(text, double precision, double precision, text, text, text, text, text, text, text, boolean) from public, anon;
grant execute on function public.report_precheck(uuid, double precision, double precision, boolean) to service_role;
grant execute on function public.submit_report(uuid, text, integer, text, double precision, double precision, text, text, text, text, text, jsonb, boolean) to service_role;
grant execute on function public.submit_issue(text, double precision, double precision, text, text, text, text, text, text, text, boolean) to authenticated, service_role;
