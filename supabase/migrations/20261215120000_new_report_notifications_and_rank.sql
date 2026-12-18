-- 1) Everyone else is told when a new report is published ("new_report" notification).
--    Sent when a report is created as active, or when a moderator approves a pending one.
--    The place is only a neighbourhood / district level label, never the street.
-- 2) Leaderboard rank: one ordering everywhere (points, then approved contributions, then the
--    older account, then id), so "Sıran" and the list never disagree on ties.

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'report_approved', 'report_rejected', 'report_cleaned', 'cleanup_joined', 'cleanup_submitted',
  'cleanup_approved', 'cleanup_rejected', 'points_awarded', 'system', 'report_status',
  'report_supported', 'report_assigned', 'points_adjusted', 'reward_redeemed', 'mystery_drop',
  'eco_points', 'new_report'));

create or replace function private.notify_new_report()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_name text;
  v_parts text[];
  v_place text;
  v_kind text;
begin
  if tg_op = 'INSERT' then
    if new.report_status is distinct from 'active' then return null; end if;
  else
    if not (old.report_status = 'pending_review' and new.report_status = 'active') then return null; end if;
  end if;

  select p.display_name into v_name from public.profiles p where p.id = new.reporter_id;

  -- address is "street, neighbourhood, district": keep the last two parts, drop the street
  v_parts := array(
    select btrim(x) from unnest(string_to_array(coalesce(new.address, ''), ',')) as x where btrim(x) <> '');
  if coalesce(array_length(v_parts, 1), 0) >= 3 then
    v_place := v_parts[array_length(v_parts, 1) - 1] || ', ' || v_parts[array_length(v_parts, 1)];
  elsif coalesce(array_length(v_parts, 1), 0) = 2 then
    v_place := v_parts[2];
  else
    v_place := nullif(btrim(coalesce(new.city, '')), '');
  end if;

  v_kind := coalesce(nullif(new.issue_type, ''), nullif(new.ai_category::text, ''), 'other');

  insert into public.notifications (user_id, type, report_id, data)
  select p.id, 'new_report', new.id,
         jsonb_build_object(
           'reporter', coalesce(nullif(btrim(v_name), ''), 'EarthCare'),
           'place', coalesce(v_place, ''),
           'kind', v_kind)
  from public.profiles p
  where p.id is distinct from new.reporter_id;
  return null;
end;
$$;

drop trigger if exists pollution_reports_notify_new on public.pollution_reports;
create trigger pollution_reports_notify_new
  after insert or update of report_status on public.pollution_reports
  for each row execute function private.notify_new_report();

-- a feed of notifications is read newest first
create index if not exists notifications_user_created_idx on public.notifications (user_id, created_at desc);

-- same ordering as the app's leaderboard list
create or replace function public.get_my_rank()
returns integer
language sql stable security definer set search_path = ''
as $$
  select case when p.leaderboard_hidden then null else (
    select count(*)::integer + 1
    from public.profiles o
    where not o.leaderboard_hidden
      and (o.total_points > p.total_points
        or (o.total_points = p.total_points and o.reports_count + o.cleans_count > p.reports_count + p.cleans_count)
        or (o.total_points = p.total_points and o.reports_count + o.cleans_count = p.reports_count + p.cleans_count
            and (o.created_at < p.created_at or (o.created_at = p.created_at and o.id < p.id))))) end
  from public.profiles p
  where p.id = (select auth.uid());
$$;

-- The badge ladder (Yeşil Filiz ... Marmaris Kahramanı) counts every EcoPuan ever earned, so
-- buying a thank-you code never lowers a badge. Added as one more key of the summary.
create or replace function public.get_my_earthcare_summary()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'total_points', p.total_points,
    'lifetime_points', greatest(p.total_points, coalesce((
      select sum(pt.points) from public.points_transactions pt
      where pt.user_id = p.id and pt.points > 0), 0)),
    'rank', public.get_my_rank(),
    'contributions', p.reports_count + p.cleans_count,
    'waste_kg', coalesce((
      select round(sum(private.config_num('earthcare.kg_per_cleanup.' || r.severity::text,
               case r.severity when 'low' then 2 when 'medium' then 5 else 10 end)), 1)
      from public.points_transactions pt
      join public.pollution_reports r on r.id = pt.report_id
      where pt.user_id = p.id and pt.transaction_type = 'cleanup_reward'
        and not exists (select 1 from public.points_transactions x
                        where x.related_transaction_id = pt.id and x.transaction_type = 'reversal')), 0),
    'rewards_used', (select count(*) from public.reward_redemptions rr
                     where rr.user_id = p.id and rr.status in ('issued', 'used'))
  )
  from public.profiles p
  where p.id = (select auth.uid());
$$;
