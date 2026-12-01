-- EcoMap 9: World Coins (My World's own in-game currency) and the World Shop.
--
-- Two currencies, fully separate:
--   * EcoPuan (existing): real-world points, spent on municipal rewards. NOT touched here: this
--     migration never writes to points_transactions, profiles.total_points or the rewards tables.
--   * World Coins (new): earned from the same approved real-world contributions, spent only in the
--     My World shop. Own wallet table, own ledger, own RPCs. There is no conversion in either
--     direction and no function that could move value between them.
--
-- My World's cleanliness level stays tied ONLY to approved contributions (user_worlds); buying shop
-- items never changes the level.
-- Additive only: nothing is dropped or deleted.

-- 1. Tables -------------------------------------------------------------------------------
alter table public.user_worlds add column if not exists sky_theme text not null default 'day';

create table if not exists public.world_wallets (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  balance integer not null default 0 check (balance >= 0),
  lifetime_earned integer not null default 0 check (lifetime_earned >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.world_coin_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount integer not null check (amount <> 0),
  kind text not null check (kind in ('contribution', 'purchase', 'reversal')),
  -- the approved contribution (or its reversal) in the EcoPuan ledger that caused this entry;
  -- unique, so one contribution can never pay out twice
  source_points_tx uuid unique references public.points_transactions (id) on delete set null,
  item_id text,
  balance_after integer not null check (balance_after >= 0),
  note text check (note is null or char_length(note) <= 120),
  created_at timestamptz not null default now()
);
create index if not exists world_coin_tx_user_idx on public.world_coin_transactions (user_id, created_at desc);

create table if not exists public.world_shop_items (
  id text primary key,
  category text not null check (category in ('sea', 'coast', 'decor')),
  name text not null,
  description text not null,
  price integer not null check (price > 0),
  max_quantity integer not null default 1 check (max_quantity between 1 and 10),
  sort integer not null default 0,
  active boolean not null default true
);

create table if not exists public.user_world_items (
  user_id uuid not null references public.profiles (id) on delete cascade,
  item_id text not null references public.world_shop_items (id),
  quantity integer not null default 1 check (quantity >= 1),
  first_purchased_at timestamptz not null default now(),
  last_purchased_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

alter table public.world_wallets enable row level security;
alter table public.world_coin_transactions enable row level security;
alter table public.world_shop_items enable row level security;
alter table public.user_world_items enable row level security;

insert into public.app_config (key, value, description) values
  ('world.coins_report', '25', 'World Coins for an approved pollution report (My World only, not EcoPuan)'),
  ('world.coins_cleanup', '40', 'World Coins for an approved cleanup (My World only, not EcoPuan)')
on conflict (key) do nothing;

-- Catalogue. Every item is drawn in the 3D world by the app (src/earthcare/world/decor.tsx).
insert into public.world_shop_items (id, category, name, description, price, max_quantity, sort) values
  ('seagrass_meadow', 'sea', 'Deniz çayırı alanı', 'Koyuna yeni bir Posidonia çayırı ekler; balıklara yuva olur.', 60, 3, 10),
  ('fish_school', 'sea', 'Balık sürüsü', 'Koyda yüzen rengârenk yeni bir balık sürüsü.', 80, 3, 20),
  ('sea_plants', 'sea', 'Su altı bitkileri', 'Akıntıyla salınan yosunlar ve deniz bitkileri.', 70, 2, 30),
  ('reef_habitat', 'sea', 'Deniz tabanı yaşam alanı', 'Süngerler, deniz yıldızları ve kestaneleriyle canlı bir dip.', 120, 2, 40),
  ('rock_formation', 'sea', 'Doğal kaya oluşumu', 'Denizden yükselen, canlılara sığınak olan kayalar.', 90, 2, 50),
  ('dolphins', 'sea', 'Yunus ailesi', 'Açıkta zıplayarak yüzen üç yunus.', 250, 1, 60),
  ('pine_grove', 'coast', 'Çam korusu', 'Tepelere yeni kızılçamlar diker.', 70, 3, 110),
  ('coastal_plants', 'coast', 'Kıyı bitkileri', 'Zakkum ve lavantalar kıyıyı renklendirir.', 40, 3, 120),
  ('small_pier', 'coast', 'Küçük iskele', 'Karşı kıyıya ahşap bir iskele ve kayığı.', 120, 1, 130),
  ('rocky_shore', 'coast', 'Kayalık sahil', 'Doğal kaya kümeleriyle sahil dekorasyonu.', 60, 2, 140),
  ('seagulls', 'coast', 'Martı sürüsü', 'Koyun üstünde süzülen yeni martılar.', 50, 2, 150),
  ('sailboat', 'decor', 'Yelkenli', 'Koyda rüzgârla süzülen bir yelkenli.', 150, 3, 210),
  ('small_boat', 'decor', 'Küçük tekne', 'Dalgalarla hafifçe sallanan bir balıkçı teknesi.', 90, 3, 220),
  ('sky_sunset', 'decor', 'Gün batımı gökyüzü', 'Dünyanı turuncu-pembe bir gün batımıyla aydınlat.', 200, 1, 230),
  ('sky_morning', 'decor', 'Altın sabah ışığı', 'Yumuşak, altın renkli bir sabah ışıklandırması.', 160, 1, 240)
on conflict (id) do nothing;

-- 2. Wallet ledger ------------------------------------------------------------------------
-- Every change goes through here: the balance and its history can never drift apart.
create or replace function private.world_wallet_add(
  p_user uuid, p_amount integer, p_kind text, p_source uuid, p_item text, p_note text)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_balance integer;
  v_new integer;
  v_applied integer;
begin
  insert into public.world_wallets (user_id) values (p_user) on conflict (user_id) do nothing;
  select w.balance into v_balance from public.world_wallets w where w.user_id = p_user for update;
  v_new := greatest(0, v_balance + p_amount);
  v_applied := v_new - v_balance;
  if v_applied = 0 then
    return v_balance;
  end if;
  update public.world_wallets w set
    balance = v_new,
    lifetime_earned = greatest(0, w.lifetime_earned + case when p_kind = 'purchase' then 0 else v_applied end),
    updated_at = now()
  where w.user_id = p_user;
  insert into public.world_coin_transactions (user_id, amount, kind, source_points_tx, item_id, balance_after, note)
  values (p_user, v_applied, p_kind, p_source, p_item, v_new, p_note);
  return v_new;
end;
$$;

-- Earning: reads the EcoPuan ledger (never writes to it). An approved report / cleanup pays
-- World Coins once; reversing that approval takes them back (never below zero).
create or replace function private.world_coins_after_ledger()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_earned record;
begin
  if new.user_id is null then
    return new;
  end if;
  if exists (select 1 from public.world_coin_transactions c where c.source_points_tx = new.id) then
    return new;
  end if;
  if new.transaction_type in ('report_reward', 'cleanup_reward') and new.points > 0 then
    perform private.world_wallet_add(
      new.user_id,
      case when new.transaction_type = 'cleanup_reward'
        then private.config_num('world.coins_cleanup', 40)::int
        else private.config_num('world.coins_report', 25)::int end,
      'contribution', new.id, null,
      case when new.transaction_type = 'cleanup_reward' then 'Onaylanan temizlik' else 'Onaylanan atık bildirimi' end);
  elsif new.transaction_type = 'reversal' and new.related_transaction_id is not null then
    select c.user_id, c.amount into v_earned
    from public.world_coin_transactions c
    where c.source_points_tx = new.related_transaction_id and c.kind = 'contribution';
    if found then
      perform private.world_wallet_add(v_earned.user_id, -v_earned.amount, 'reversal', new.id, null, 'Onay geri alındı');
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists points_transactions_world_coins on public.points_transactions;
create trigger points_transactions_world_coins
  after insert on public.points_transactions
  for each row execute function private.world_coins_after_ledger();

-- New users get an (empty) wallet right away.
create or replace function private.world_wallet_for_new_profile()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.world_wallets (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists profiles_world_wallet on public.profiles;
create trigger profiles_world_wallet
  after insert on public.profiles
  for each row execute function private.world_wallet_for_new_profile();

-- 3. API ----------------------------------------------------------------------------------
create or replace function public.get_world_shop()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  return jsonb_build_object(
    'signed_in', v_uid is not null,
    'balance', coalesce((select w.balance from public.world_wallets w where w.user_id = v_uid), 0),
    'lifetime_earned', coalesce((select w.lifetime_earned from public.world_wallets w where w.user_id = v_uid), 0),
    'sky_theme', coalesce((select uw.sky_theme from public.user_worlds uw where uw.user_id = v_uid), 'day'),
    'earn', jsonb_build_object(
      'report', private.config_num('world.coins_report', 25)::int,
      'cleanup', private.config_num('world.coins_cleanup', 40)::int),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id, 'category', i.category, 'name', i.name, 'description', i.description,
        'price', i.price, 'max_quantity', i.max_quantity, 'owned', coalesce(u.quantity, 0)) order by i.sort)
      from public.world_shop_items i
      left join public.user_world_items u on u.item_id = i.id and u.user_id = v_uid
      where i.active), '[]'::jsonb),
    'history', coalesce((
      select jsonb_agg(jsonb_build_object(
        'amount', t.amount, 'kind', t.kind, 'item_id', t.item_id, 'note', t.note,
        'balance_after', t.balance_after, 'created_at', t.created_at) order by t.created_at desc)
      from (select * from public.world_coin_transactions c where c.user_id = v_uid
            order by c.created_at desc limit 20) t), '[]'::jsonb));
end;
$$;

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
  -- wake the user's My World subscription (Realtime) so the new item appears at once
  update public.user_worlds uw set last_updated_at = now() where uw.user_id = v_uid;
  return jsonb_build_object('status', 'ok', 'item_id', it.id, 'quantity', coalesce(v_owned, 0) + 1, 'balance', v_new);
end;
$$;

create or replace function public.set_world_sky(p_theme text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_theme is null or p_theme not in ('day', 'sunset', 'morning') then
    raise exception 'invalid_theme' using errcode = 'P0001';
  end if;
  if p_theme <> 'day' and not exists (
    select 1 from public.user_world_items u where u.user_id = v_uid and u.item_id = 'sky_' || p_theme) then
    raise exception 'theme_not_owned' using errcode = '42501';
  end if;
  update public.user_worlds uw set sky_theme = p_theme, last_updated_at = now() where uw.user_id = v_uid;
  return jsonb_build_object('status', 'ok', 'sky_theme', p_theme);
end;
$$;

-- My World now also returns the coins, the owned items and the sky (one call draws the world).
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
    'server_time', now());
end;
$$;

-- 4. Access and realtime ------------------------------------------------------------------
revoke execute on function public.get_world_shop() from public;
revoke execute on function public.buy_world_item(text) from public, anon;
revoke execute on function public.set_world_sky(text) from public, anon;
grant execute on function public.get_world_shop() to anon, authenticated, service_role;
grant execute on function public.buy_world_item(text) to authenticated, service_role;
grant execute on function public.set_world_sky(text) to authenticated, service_role;

grant all on public.world_wallets, public.world_coin_transactions, public.world_shop_items, public.user_world_items to service_role;
grant select on public.world_wallets, public.world_coin_transactions, public.user_world_items to authenticated;
grant select on public.world_shop_items to anon, authenticated;

drop policy if exists "Own world wallet" on public.world_wallets;
create policy "Own world wallet" on public.world_wallets for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_points_admin()));
drop policy if exists "Own world coin history" on public.world_coin_transactions;
create policy "Own world coin history" on public.world_coin_transactions for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_points_admin()));
drop policy if exists "Own world items" on public.user_world_items;
create policy "Own world items" on public.user_world_items for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_points_admin()));
drop policy if exists "Shop catalogue is public" on public.world_shop_items;
create policy "Shop catalogue is public" on public.world_shop_items for select to anon, authenticated
  using (active);

do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'world_wallets') then
    alter publication supabase_realtime add table public.world_wallets;
  end if;
end $$;

-- 5. Backfill: existing users get World Coins for their past approved contributions --------
insert into public.world_wallets (user_id) select p.id from public.profiles p on conflict (user_id) do nothing;

do $$
declare
  t record;
begin
  for t in
    select pt.* from public.points_transactions pt
    where pt.user_id is not null
      and pt.transaction_type in ('report_reward', 'cleanup_reward') and pt.points > 0
      and not exists (select 1 from public.points_transactions x
                      where x.related_transaction_id = pt.id and x.transaction_type = 'reversal')
      and not exists (select 1 from public.world_coin_transactions c where c.source_points_tx = pt.id)
    order by pt.created_at
  loop
    perform private.world_wallet_add(
      t.user_id,
      case when t.transaction_type = 'cleanup_reward'
        then private.config_num('world.coins_cleanup', 40)::int
        else private.config_num('world.coins_report', 25)::int end,
      'contribution', t.id, null, 'Geçmiş katkı');
  end loop;
end $$;
