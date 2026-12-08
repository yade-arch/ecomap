-- EcoMap 11c: My World XP, levels and their reward.
--   * XP: 100 for every approved contribution, plus the XP of every object bought in the shop
--     (30 for the cheap ones, 40 for the bigger ones). Neither can be faked from the app.
--   * Every new level pays real EcoPuan (world.level_reward, 30), once.
--   * A level lost to a reversed approval gives its reward back; winning it again pays again.
--   * Levels reached before this migration are recorded with 0 points (no retroactive payout).
--   * World Coins and the shop are not involved.

insert into public.app_config (key, value, description) values
  ('world.level_reward', '30', 'My World: EcoPuan for every new level')
on conflict (key) do nothing;

-- XP an object gives when it is bought, and the XP a user has collected that way
alter table public.world_shop_items add column if not exists xp integer not null default 0;
alter table public.world_shop_items drop constraint if exists world_shop_items_xp_check;
alter table public.world_shop_items add constraint world_shop_items_xp_check check (xp between 0 and 1000);
update public.world_shop_items set xp = case when price >= 20 then 40 else 30 end where active;
alter table public.user_worlds add column if not exists item_xp integer not null default 0;
alter table public.user_worlds drop constraint if exists user_worlds_item_xp_check;
alter table public.user_worlds add constraint user_worlds_item_xp_check check (item_xp >= 0);

-- Level for an amount of XP. Same table as src/earthcare/world/model.ts (contributions x 100).
create or replace function private.world_player_level(p_xp integer)
returns integer
language sql immutable set search_path = ''
as $$
  select case
    when coalesce(p_xp, 0) >= 4900 then 15 + (p_xp - 4900) / 600
    else (select count(*)::int
          from unnest(array[0, 2, 4, 6, 9, 12, 15, 18, 22, 26, 30, 34, 39, 44, 49]) as t(at)
          where t.at * 100 <= greatest(0, coalesce(p_xp, 0)))
  end;
$$;

create or replace function private.world_xp(w public.user_worlds)
returns integer
language sql immutable set search_path = ''
as $$ select coalesce(w.approved_contributions, 0) * 100 + coalesce(w.item_xp, 0) $$;

create table if not exists public.world_level_rewards (
  user_id uuid not null references public.profiles (id) on delete cascade,
  level integer not null check (level >= 2),
  points integer not null check (points >= 0),
  points_tx uuid references public.points_transactions (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, level)
);
alter table public.world_level_rewards enable row level security;

insert into public.world_level_rewards (user_id, level, points)
select uw.user_id, g.level, 0
from public.user_worlds uw
cross join lateral generate_series(2, private.world_player_level(private.world_xp(uw))) as g(level)
on conflict (user_id, level) do nothing;

create or replace function private.world_level_rewards_sync()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_level integer;
  v_points integer;
  v_lv integer;
  v_row record;
  v_tx uuid;
begin
  if tg_op = 'UPDATE' and private.world_xp(new) = private.world_xp(old) then
    return null;
  end if;
  v_level := private.world_player_level(private.world_xp(new));
  v_points := greatest(0, private.config_num('world.level_reward', 30))::int;

  for v_row in
    delete from public.world_level_rewards r
    where r.user_id = new.user_id and r.level > v_level and r.points > 0
    returning r.points, r.points_tx
  loop
    if v_row.points_tx is not null then
      perform private.award_points(new.user_id, 'reversal', -v_row.points, null, null, 'world_level_reverted', v_row.points_tx);
    end if;
  end loop;

  for v_lv in 2 .. v_level loop
    insert into public.world_level_rewards (user_id, level, points) values (new.user_id, v_lv, v_points)
    on conflict (user_id, level) do nothing;
    if found and v_points > 0 then
      v_tx := private.award_points(new.user_id, 'world_level_reward', v_points, null, null, 'Dünyam: seviye ' || v_lv);
      update public.world_level_rewards r set points_tx = v_tx where r.user_id = new.user_id and r.level = v_lv;
      perform private.notify(new.user_id, 'system', null,
        jsonb_build_object('kind', 'world_reward', 'level', v_lv, 'points', v_points));
    end if;
  end loop;
  return null;
end;
$$;

drop trigger if exists user_worlds_level_rewards on public.user_worlds;
create trigger user_worlds_level_rewards
  after insert or update of approved_contributions, item_xp on public.user_worlds
  for each row execute function private.world_level_rewards_sync();

-- Same as before, without the notification of the old four-stage world.
create or replace function private.world_recompute(p_user uuid)
returns public.user_worlds
language plpgsql security definer set search_path = ''
as $$
declare
  v_total integer;
  v_last timestamptz;
  v_level smallint;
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
  return w;
end;
$$;

-- get_my_world also tells the app the level and what a level pays.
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
    'world_coins', coalesce((select wl.balance from public.world_wallets wl where wl.user_id = v_uid), 0),
    'items', coalesce((select jsonb_object_agg(u.item_id, u.quantity) from public.user_world_items u
                       where u.user_id = v_uid), '{}'::jsonb),
    'item_xp', w.item_xp,
    'player_level', private.world_player_level(private.world_xp(w)),
    'level_reward_points', private.config_num('world.level_reward', 30)::int,
    'level_points_earned', coalesce((select sum(r.points)::int from public.world_level_rewards r where r.user_id = v_uid), 0),
    'server_time', now());
end;
$$;

grant all on public.world_level_rewards to service_role;
grant select on public.world_level_rewards to authenticated;

drop policy if exists "Own world level rewards" on public.world_level_rewards;
create policy "Own world level rewards" on public.world_level_rewards for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_points_admin()));

-- Buying an object also gives its XP (a new level pays through the trigger above).
create or replace function public.buy_world_item(p_item text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  it public.world_shop_items;
  v_owned integer;
  v_balance integer;
  v_new integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select * into it from public.world_shop_items i where i.id = p_item and i.active;
  if not found then
    raise exception 'item_not_found' using errcode = 'P0002';
  end if;
  insert into public.world_wallets (user_id) values (v_uid) on conflict (user_id) do nothing;
  -- lock the wallet first: two taps at once cannot both spend the same coins
  select w.balance into v_balance from public.world_wallets w where w.user_id = v_uid for update;
  select u.quantity into v_owned from public.user_world_items u where u.user_id = v_uid and u.item_id = it.id;
  if coalesce(v_owned, 0) >= it.max_quantity then
    raise exception 'item_limit_reached' using errcode = 'P0001';
  end if;
  if v_balance < it.price then
    raise exception 'insufficient_world_coins' using errcode = 'P0001';
  end if;
  v_new := private.world_wallet_add(v_uid, -it.price, 'purchase', null, it.id, it.name);
  insert into public.user_world_items as u (user_id, item_id) values (v_uid, it.id)
  on conflict (user_id, item_id) do update set quantity = u.quantity + 1, last_purchased_at = now();
  perform private.world_recompute(v_uid);
  -- the XP, and a wake-up for the user's My World subscription (Realtime)
  update public.user_worlds uw set item_xp = uw.item_xp + it.xp, last_updated_at = now() where uw.user_id = v_uid;
  return jsonb_build_object('status', 'ok', 'item_id', it.id, 'quantity', coalesce(v_owned, 0) + 1,
                            'balance', v_new, 'xp', it.xp);
end;
$$;
