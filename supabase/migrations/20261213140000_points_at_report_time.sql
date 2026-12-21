-- Reporting pays at once (cleaning stays a separate, optional reward). A "report anyway" report at
-- an occupied spot is published like any other. Photos the AI rejects are still refused.
-- Anti-spam: while a photo cannot be AI-checked, a user earns points for at most 3 such reports a
-- day; later ones are still published, without points. AI-checked reports are not limited.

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
    if v_decision = 'unavailable' then
      -- one submission per user at a time, so parallel requests cannot pass the limit together
      perform pg_advisory_xact_lock(hashtext('unchecked_report:' || p_reporter::text));
      if (select count(*)
          from public.points_transactions pt
          join public.pollution_reports pr on pr.id = pt.report_id
          where pt.user_id = p_reporter and pt.transaction_type = 'report_reward'
            and pr.ai_analysis_status = 'unavailable'
            and pt.created_at >= date_trunc('day', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul') >= 3 then
        v_points := 0;
      end if;
    end if;
    if v_points > 0 and private.award_points(p_reporter, 'report_reward', v_points, v_report.id, null, 'report_accepted') is null then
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
