-- EcoMap 20: reward QR codes (Çay / Kahve), rebuilt.
--   * a code costs 50 EcoPuan, lives 90 seconds and works once;
--   * a citizen creates at most 15 codes in a calendar month (Europe/Istanbul). Earning points has no limit;
--   * the QR content is signed (HMAC-SHA256) with a key that never leaves the database, and carries a
--     random token, so it can be neither guessed nor changed;
--   * the content is handed out only while the code is live, and only to its owner. The history has no codes;
--   * municipality staff read codes; municipality admins also see the usage report.
-- Every rule is enforced here with row locks and the database clock; the app only displays the result.
-- An expired code is not refunded (the app says so before the citizen confirms).

-- ---------------------------------------------------------------------------
-- Rules in one place
-- ---------------------------------------------------------------------------
create or replace function private.reward_qr_lifetime()
returns interval language sql immutable set search_path = '' as $$ select interval '90 seconds' $$;

create or replace function private.reward_qr_monthly_limit()
returns integer language sql immutable set search_path = '' as $$ select 15 $$;

-- Start of the current day / month in Turkey; null = no lower bound.
create or replace function private.reward_period_start(p_period text)
returns timestamptz
language plpgsql volatile set search_path = ''
as $$
begin
  if p_period is null or p_period not in ('day', 'month', 'all') then
    raise exception 'invalid_period' using errcode = 'P0001';
  end if;
  if p_period = 'all' then
    return null;
  end if;
  return date_trunc(p_period, clock_timestamp() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul';
end;
$$;

-- What a person sees: a code nobody read in time is expired, even if no one has written that down yet.
create or replace function private.reward_qr_status(p_status text, p_expires_at timestamptz)
returns text
language sql volatile set search_path = ''
as $$
  select case when p_status = 'issued' and p_expires_at <= clock_timestamp() then 'expired' else p_status end;
$$;

-- Desk staff: platform admins and every member of a municipality team.
create or replace function private.can_read_reward_qr()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.is_admin()
      or exists (select 1 from public.municipal_users mu where mu.user_id = (select auth.uid()));
$$;

-- ---------------------------------------------------------------------------
-- Catalogue: tea and coffee, 50 EcoPuan each. Older rewards are switched off, not deleted.
-- ---------------------------------------------------------------------------
insert into public.rewards (slug, title, subtitle, description, partner, cost, icon, accent, sort_order, valid_minutes, active)
values
  ('cay', 'Çay', '1 bardak çay', 'QR kodu görevliye okutarak bir bardak çay al.', 'Anlaşmalı kafe', 50, 'tea', '#B45309', 1, 5, true),
  ('kahve', 'Kahve', '1 fincan kahve', 'QR kodu görevliye okutarak bir fincan kahve al.', 'Anlaşmalı kafe', 50, 'cafe', '#E8711A', 2, 5, true)
on conflict (slug) do update set cost = excluded.cost, active = true;

update public.rewards set active = false where slug not in ('cay', 'kahve');
comment on column public.rewards.valid_minutes is 'Unused since reward QR codes live 90 seconds (private.reward_qr_lifetime).';

-- ---------------------------------------------------------------------------
-- Redemptions: a random single-use token instead of the short code
-- ---------------------------------------------------------------------------
alter table public.reward_redemptions alter column code drop not null;
alter table public.reward_redemptions add column if not exists token uuid unique;
create index if not exists reward_redemptions_created_idx on public.reward_redemptions (created_at desc);

-- Codes made before this migration stay in the history but can no longer be used.
update public.reward_redemptions set status = 'expired', expires_at = least(expires_at, now())
where status = 'issued' and token is null;

-- The app may read the rows (RLS: own rows, admins all), never the code or the token.
-- Realtime applies the same column rights.
revoke select on public.reward_redemptions from authenticated;
grant select (id, user_id, reward_id, points_spent, transaction_id, status, expires_at, used_at, created_at)
  on public.reward_redemptions to authenticated;

-- The old endpoints made / accepted long-lived codes. Older app versions get an error and spend nothing.
drop function if exists public.redeem_reward(uuid);
drop function if exists public.muni_use_redemption(text);
delete from public.app_config where key = 'limits.redemptions_per_day';

-- ---------------------------------------------------------------------------
-- Signing
-- ---------------------------------------------------------------------------
create table if not exists private.reward_qr_key (
  only_row boolean primary key default true check (only_row),
  secret bytea not null
);
alter table private.reward_qr_key enable row level security;
revoke all on private.reward_qr_key from public, anon, authenticated, service_role;
insert into private.reward_qr_key (secret) values (extensions.gen_random_bytes(32)) on conflict do nothing;

create or replace function private.base64url(p_data bytea)
returns text language sql immutable set search_path = ''
as $$ select translate(encode(p_data, 'base64'), E'+/=\n', '-_') $$;

create or replace function private.reward_qr_sign(p_body text)
returns text
language sql stable security definer set search_path = ''
as $$
  select private.base64url(extensions.hmac(convert_to(p_body, 'UTF8'), k.secret, 'sha256'))
  from private.reward_qr_key k;
$$;

-- EARTHCARE1.<base64url json>.<signature>; the json names the user, reward, times and token.
create or replace function private.reward_qr_payload(p_row public.reward_redemptions)
returns text
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_body text;
begin
  select 'EARTHCARE1.' || private.base64url(convert_to(json_build_object(
    'userId', p_row.user_id, 'rewardType', r.slug,
    'createdAt', floor(extract(epoch from p_row.created_at)),
    'expiresAt', floor(extract(epoch from p_row.expires_at)),
    'token', p_row.token)::text, 'UTF8'))
  into v_body
  from public.rewards r where r.id = p_row.reward_id;
  return v_body || '.' || private.reward_qr_sign(v_body);
end;
$$;

create or replace function private.reward_qr_json(p_row public.reward_redemptions)
returns jsonb
language sql volatile security definer set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_row.id, 'payload', private.reward_qr_payload(p_row),
    'reward_title', r.title, 'reward_icon', r.icon, 'points_spent', p_row.points_spent,
    'created_at', p_row.created_at, 'expires_at', p_row.expires_at, 'server_now', clock_timestamp())
  from public.rewards r where r.id = p_row.reward_id;
$$;

-- Codes made this calendar month, used or not (codes from before this migration do not count).
create or replace function private.reward_qr_used_this_month(p_user uuid)
returns integer
language sql volatile security definer set search_path = ''
as $$
  select count(*)::integer from public.reward_redemptions rr
  where rr.user_id = p_user and rr.token is not null
    and rr.created_at >= private.reward_period_start('month');
$$;

-- ---------------------------------------------------------------------------
-- Citizen
-- ---------------------------------------------------------------------------
-- Takes the points and creates the code in one transaction. The profile row is locked first, so two
-- requests of the same citizen run one after the other: the second sees the first one's code,
-- monthly count and balance. Times are read AFTER the lock (now() would be the time before the wait).
create or replace function public.create_reward_qr(p_reward_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_reward public.rewards;
  v_balance integer;
  v_now timestamptz;
  v_tx uuid;
  v_row public.reward_redemptions;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if private.is_banned(v_uid) then
    raise exception 'banned' using errcode = '42501';
  end if;

  select p.total_points into v_balance from public.profiles p where p.id = v_uid for update;
  if not found then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;
  v_now := clock_timestamp();

  select * into v_reward from public.rewards r where r.id = p_reward_id and r.active;
  if not found then
    raise exception 'reward_not_found' using errcode = 'P0002';
  end if;
  -- one live code at a time: a double tap must not pay twice
  if exists (select 1 from public.reward_redemptions rr
             where rr.user_id = v_uid and rr.status = 'issued' and rr.expires_at > v_now) then
    raise exception 'active_code_exists' using errcode = 'P0001';
  end if;
  if private.reward_qr_used_this_month(v_uid) >= private.reward_qr_monthly_limit() then
    raise exception 'monthly_limit_reached' using errcode = 'P0001';
  end if;
  if v_balance < v_reward.cost then
    raise exception 'insufficient_points' using errcode = 'P0001';
  end if;

  update public.reward_redemptions rr set status = 'expired'
  where rr.user_id = v_uid and rr.status = 'issued';

  insert into public.points_transactions (user_id, transaction_type, points, reason)
  values (v_uid, 'reward_redeem', -v_reward.cost, left('reward:' || v_reward.slug, 200))
  returning id into v_tx;  -- the ledger trigger updates profiles.total_points

  insert into public.reward_redemptions (user_id, reward_id, token, points_spent, transaction_id, created_at, expires_at)
  values (v_uid, v_reward.id, gen_random_uuid(), v_reward.cost, v_tx, v_now, v_now + private.reward_qr_lifetime())
  returning * into v_row;

  return private.reward_qr_json(v_row);
end;
$$;

-- Monthly allowance, plus the live code if there is one (so a lost answer does not cost the citizen a code).
create or replace function public.get_my_reward_qr()
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_limit integer := private.reward_qr_monthly_limit();
  v_used integer;
  v_row public.reward_redemptions;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  v_used := private.reward_qr_used_this_month(v_uid);
  select * into v_row from public.reward_redemptions rr
  where rr.user_id = v_uid and rr.token is not null and rr.status = 'issued' and rr.expires_at > clock_timestamp()
  order by rr.created_at desc limit 1;
  return jsonb_build_object(
    'monthly_limit', v_limit, 'used', v_used, 'remaining', greatest(v_limit - v_used, 0),
    'active', case when v_row.id is not null then private.reward_qr_json(v_row) end);
end;
$$;

-- History as text only: no code, no token.
create or replace function public.get_my_reward_qr_history(p_limit integer default 30, p_offset integer default 0)
returns table (id uuid, reward_title text, reward_icon text, points_spent integer, status text,
               created_at timestamptz, used_at timestamptz)
language plpgsql volatile security definer set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  return query
    select rr.id, r.title, r.icon, rr.points_spent, private.reward_qr_status(rr.status, rr.expires_at),
           rr.created_at, rr.used_at
    from public.reward_redemptions rr join public.rewards r on r.id = rr.reward_id
    where rr.user_id = (select auth.uid())
    order by rr.created_at desc, rr.id
    limit least(greatest(coalesce(p_limit, 30), 1), 100) offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

-- ---------------------------------------------------------------------------
-- Desk staff: read a code. Returns accepted = true exactly once per code.
-- status: used | already_used | expired | cancelled | invalid
-- ---------------------------------------------------------------------------
create or replace function public.muni_use_reward_qr(p_payload text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_parts text[] := string_to_array(btrim(coalesce(p_payload, '')), '.');
  v_data jsonb;
  v_row public.reward_redemptions;
  v_now timestamptz;
  v_status text;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not private.can_read_reward_qr() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  if char_length(p_payload) > 1000 or coalesce(array_length(v_parts, 1), 0) <> 3 or v_parts[1] <> 'EARTHCARE1'
     or v_parts[3] is distinct from private.reward_qr_sign(v_parts[1] || '.' || v_parts[2]) then
    return jsonb_build_object('accepted', false, 'status', 'invalid');
  end if;
  -- the signature is ours, so the content is well formed
  v_data := convert_from(decode(
    rpad(translate(v_parts[2], '-_', '+/'), ((char_length(v_parts[2]) + 3) / 4) * 4, '='), 'base64'), 'UTF8')::jsonb;

  -- the lock makes two readers of the same code run one after the other
  select * into v_row from public.reward_redemptions rr
  where rr.token = (v_data ->> 'token')::uuid and rr.user_id = (v_data ->> 'userId')::uuid
  for update;
  if not found then
    return jsonb_build_object('accepted', false, 'status', 'invalid');
  end if;

  v_now := clock_timestamp();
  if v_row.status = 'issued' and v_row.expires_at > v_now then
    update public.reward_redemptions rr set status = 'used', used_at = v_now, used_by = v_uid where rr.id = v_row.id;
    v_status := 'used';
  elsif v_row.status = 'issued' then
    update public.reward_redemptions rr set status = 'expired' where rr.id = v_row.id;
    v_status := 'expired';
  else
    v_status := case v_row.status when 'used' then 'already_used' else v_row.status end;
  end if;

  return jsonb_build_object(
    'accepted', v_status = 'used', 'status', v_status,
    'reward_title', (select r.title from public.rewards r where r.id = v_row.reward_id),
    'user_name', (select p.display_name from public.profiles p where p.id = v_row.user_id),
    'created_at', v_row.created_at,
    'used_at', case when v_status = 'used' then v_now else v_row.used_at end);
end;
$$;

-- ---------------------------------------------------------------------------
-- Municipality admin: usage report. p_period: 'day' | 'month' | 'all'
-- ---------------------------------------------------------------------------
create or replace function public.muni_reward_qr_stats(p_period text default 'all')
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_from timestamptz := private.reward_period_start(p_period);
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not private.is_points_admin() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return (
    select jsonb_build_object(
      'created', count(*),
      'used', count(*) filter (where s.status = 'used'),
      'expired', count(*) filter (where s.status = 'expired'),
      'active', count(*) filter (where s.status = 'issued'),
      'points', coalesce(sum(s.points_spent), 0))
    from (select private.reward_qr_status(rr.status, rr.expires_at) as status, rr.points_spent
          from public.reward_redemptions rr where v_from is null or rr.created_at >= v_from) s);
end;
$$;

create or replace function public.muni_reward_qr_users(
  p_period text default 'all', p_search text default null, p_limit integer default 50, p_offset integer default 0)
returns table (user_id uuid, display_name text, city text, created integer, used integer, expired integer, last_at timestamptz)
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_from timestamptz := private.reward_period_start(p_period);
  v_search text := lower(nullif(btrim(coalesce(p_search, '')), ''));
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not private.is_points_admin() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return query
    select p.id, p.display_name, p.city, count(*)::integer,
           (count(*) filter (where private.reward_qr_status(rr.status, rr.expires_at) = 'used'))::integer,
           (count(*) filter (where private.reward_qr_status(rr.status, rr.expires_at) = 'expired'))::integer,
           max(rr.created_at)
    from public.reward_redemptions rr join public.profiles p on p.id = rr.user_id
    where (v_from is null or rr.created_at >= v_from)
      and (v_search is null or strpos(lower(p.display_name), v_search) > 0 or strpos(lower(coalesce(p.city, '')), v_search) > 0)
    group by p.id
    order by count(*) desc, max(rr.created_at) desc, p.id
    limit least(greatest(coalesce(p_limit, 50), 1), 200) offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

-- user_name is null for a deleted account.
create or replace function public.muni_reward_qr_log(
  p_period text default 'all', p_user_id uuid default null, p_limit integer default 50, p_offset integer default 0)
returns table (id uuid, user_id uuid, user_name text, reward_title text, reward_icon text, points_spent integer,
               status text, created_at timestamptz, used_at timestamptz, used_by_name text)
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_from timestamptz := private.reward_period_start(p_period);
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not private.is_points_admin() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return query
    select rr.id, rr.user_id, p.display_name, r.title, r.icon, rr.points_spent,
           private.reward_qr_status(rr.status, rr.expires_at), rr.created_at, rr.used_at, s.display_name
    from public.reward_redemptions rr
    join public.rewards r on r.id = rr.reward_id
    left join public.profiles p on p.id = rr.user_id
    left join public.profiles s on s.id = rr.used_by
    where (v_from is null or rr.created_at >= v_from) and (p_user_id is null or rr.user_id = p_user_id)
    order by rr.created_at desc, rr.id
    limit least(greatest(coalesce(p_limit, 50), 1), 200) offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

-- ---------------------------------------------------------------------------
-- Access
-- ---------------------------------------------------------------------------
revoke execute on function
  private.reward_qr_lifetime(), private.reward_qr_monthly_limit(), private.reward_period_start(text),
  private.reward_qr_status(text, timestamptz), private.can_read_reward_qr(), private.base64url(bytea),
  private.reward_qr_sign(text), private.reward_qr_payload(public.reward_redemptions),
  private.reward_qr_json(public.reward_redemptions), private.reward_qr_used_this_month(uuid)
  from public, anon, authenticated;

revoke execute on function
  public.create_reward_qr(uuid), public.get_my_reward_qr(), public.get_my_reward_qr_history(integer, integer),
  public.muni_use_reward_qr(text), public.muni_reward_qr_stats(text),
  public.muni_reward_qr_users(text, text, integer, integer), public.muni_reward_qr_log(text, uuid, integer, integer)
  from public, anon;
grant execute on function
  public.create_reward_qr(uuid), public.get_my_reward_qr(), public.get_my_reward_qr_history(integer, integer),
  public.muni_use_reward_qr(text), public.muni_reward_qr_stats(text),
  public.muni_reward_qr_users(text, text, integer, integer), public.muni_reward_qr_log(text, uuid, integer, integer)
  to authenticated, service_role;
