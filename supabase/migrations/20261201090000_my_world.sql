-- EcoMap 8: "My World" — each user's personal 3D bay that comes back to life as their real
-- contributions are approved.
--
--   * Progress is DERIVED from the points ledger: every approved report / cleanup reward
--     (by the AI or by municipal staff) that was not reversed is one contribution. So:
--       - an AI approval updates My World automatically (ledger trigger below),
--       - a reversal also removes the contribution,
--       - existing users start at the right level (backfill at the end of this file).
--   * The level and the unlocked scene elements are computed here, never in the app.
--   * The app reads it with get_my_world() and listens to user_worlds over Realtime.
-- Additive only: nothing is dropped or deleted.

-- 1. Table --------------------------------------------------------------------------------
create table if not exists public.user_worlds (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  current_level smallint not null default 1 check (current_level between 1 and 4),
  approved_contributions integer not null default 0 check (approved_contributions >= 0),
  unlocked_elements text[] not null default '{}',
  last_contribution_at timestamptz,
  last_level_up_at timestamptz,
  last_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.user_worlds enable row level security;

comment on table public.user_worlds is
  'My World: personal 3D ecosystem level, derived from approved contributions in points_transactions.';

-- Level thresholds (approved contributions), adjustable without a release.
insert into public.app_config (key, value, description) values
  ('world.level2_at', '3', 'My World: approved contributions for level 2 (Temizlenmeye Başlayan Dünya)'),
  ('world.level3_at', '7', 'My World: approved contributions for level 3 (Canlanan Dünya)'),
  ('world.level4_at', '15', 'My World: approved contributions for level 4 (Sağlıklı Ekosistem)')
on conflict (key) do nothing;

-- 2. Rules --------------------------------------------------------------------------------
create or replace function private.world_level_for(p_total integer)
returns smallint
language sql stable security definer set search_path = ''
as $$
  select (case
    when p_total >= private.config_num('world.level4_at', 15) then 4
    when p_total >= private.config_num('world.level3_at', 7) then 3
    when p_total >= private.config_num('world.level2_at', 3) then 2
    else 1 end)::smallint;
$$;

-- Scene elements unlocked at each level (cumulative). The app draws exactly these.
create or replace function private.world_elements_for(p_level smallint)
returns text[]
language sql immutable set search_path = ''
as $$
  select array['sea', 'shore', 'pines', 'clouds']
    || case when p_level >= 2 then array['seagrass', 'clear_shallows'] else array[]::text[] end
    || case when p_level >= 3 then array['fish', 'seagulls', 'forest'] else array[]::text[] end
    || case when p_level >= 4 then array['sea_turtle', 'sailboat', 'sun_rays', 'reef_fish'] else array[]::text[] end;
$$;

create or replace function private.world_recompute(p_user uuid)
returns public.user_worlds
language plpgsql security definer set search_path = ''
as $$
declare
  v_total integer;
  v_last timestamptz;
  v_level smallint;
  v_old smallint;
  w public.user_worlds;
begin
  if p_user is null or not exists (select 1 from public.profiles p where p.id = p_user) then
    return null;
  end if;

  select count(*)::int, max(pt.created_at)
    into v_total, v_last
  from public.points_transactions pt
  where pt.user_id = p_user
    and pt.transaction_type in ('report_reward', 'cleanup_reward')
    and pt.points > 0
    and not exists (select 1 from public.points_transactions x
                    where x.related_transaction_id = pt.id and x.transaction_type = 'reversal');

  v_level := private.world_level_for(v_total);
  select uw.current_level into v_old from public.user_worlds uw where uw.user_id = p_user;

  insert into public.user_worlds as uw
    (user_id, current_level, approved_contributions, unlocked_elements, last_contribution_at,
     last_level_up_at, last_updated_at)
  values (p_user, v_level, v_total, private.world_elements_for(v_level), v_last,
          case when v_level > 1 then now() end, now())
  on conflict (user_id) do update set
    current_level = excluded.current_level,
    approved_contributions = excluded.approved_contributions,
    unlocked_elements = excluded.unlocked_elements,
    last_contribution_at = excluded.last_contribution_at,
    last_level_up_at = case when excluded.current_level > uw.current_level then now() else uw.last_level_up_at end,
    -- only touch the timestamp when something changed, so Realtime does not fire on every read
    last_updated_at = case
      when (uw.current_level, uw.approved_contributions, uw.last_contribution_at)
           is distinct from (excluded.current_level, excluded.approved_contributions, excluded.last_contribution_at)
      then now() else uw.last_updated_at end
  returning * into w;

  if v_old is not null and v_level > v_old then
    perform private.notify(p_user, 'system', null,
      jsonb_build_object('kind', 'world_level', 'level', v_level));
  end if;
  return w;
end;
$$;

-- 3. Keep it in sync ----------------------------------------------------------------------
-- Every reward (AI approval, municipal approval, cleanup) and every reversal goes through the ledger.
create or replace function private.world_after_ledger()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.user_id is not null and new.transaction_type in ('report_reward', 'cleanup_reward', 'reversal') then
    perform private.world_recompute(new.user_id);
  end if;
  return new;
end;
$$;

drop trigger if exists points_transactions_my_world on public.points_transactions;
create trigger points_transactions_my_world
  after insert on public.points_transactions
  for each row execute function private.world_after_ledger();

-- New users get a (level 1) world right away.
create or replace function private.world_for_new_profile()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.user_worlds (user_id, unlocked_elements)
  values (new.id, private.world_elements_for(1::smallint))
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists profiles_my_world on public.profiles;
create trigger profiles_my_world
  after insert on public.profiles
  for each row execute function private.world_for_new_profile();

-- 4. API ----------------------------------------------------------------------------------
create or replace function public.get_my_world()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  w public.user_worlds;
  v_next integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  w := private.world_recompute(v_uid);
  if w.user_id is null then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;
  v_next := case w.current_level
    when 1 then private.config_num('world.level2_at', 3)::int
    when 2 then private.config_num('world.level3_at', 7)::int
    when 3 then private.config_num('world.level4_at', 15)::int
    else null end;
  return to_jsonb(w) || jsonb_build_object(
    'next_level_at', v_next,
    'contributions_to_next', case when v_next is null then 0 else greatest(0, v_next - w.approved_contributions) end,
    'server_time', now());
end;
$$;

-- 5. Access and realtime ------------------------------------------------------------------
revoke execute on function public.get_my_world() from public, anon;
grant execute on function public.get_my_world() to authenticated, service_role;

grant all on public.user_worlds to service_role;
grant select on public.user_worlds to authenticated;

drop policy if exists "Users see their own world, admins see all" on public.user_worlds;
create policy "Users see their own world, admins see all"
  on public.user_worlds for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_points_admin()));

do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'user_worlds') then
    alter publication supabase_realtime add table public.user_worlds;
  end if;
end $$;

-- 6. Backfill: every existing user starts at the level of their past approved contributions.
select private.world_recompute(p.id) from public.profiles p;
