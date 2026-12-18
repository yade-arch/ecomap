-- Push notifications that arrive even when the app is closed.
-- 1) each phone registers its Expo push token for the signed-in user;
-- 2) after a new report's "new_report" rows are written, the server function push-notify is asked
--    (pg_net, after commit) to send them. The function sends each row only once.

create table if not exists public.push_tokens (
  token text primary key check (token ~ '^Expo(nent)?PushToken\[[^\]]{10,200}\]$'),
  user_id uuid not null references public.profiles (id) on delete cascade,
  platform text not null check (platform in ('android', 'ios')),
  updated_at timestamptz not null default now()
);
create index if not exists push_tokens_user_idx on public.push_tokens (user_id);
-- no policies: the app only uses the two functions below, the server function uses the service role
alter table public.push_tokens enable row level security;
revoke all on public.push_tokens from anon, authenticated;
grant all on public.push_tokens to service_role;

alter table public.notifications add column if not exists pushed_at timestamptz;

create or replace function public.register_push_token(p_token text, p_platform text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  -- a phone belongs to whoever signed in on it last
  insert into public.push_tokens (token, user_id, platform) values (p_token, v_uid, p_platform)
  on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
end;
$$;

create or replace function public.unregister_push_token(p_token text)
returns void language sql security definer set search_path = ''
as $$
  delete from public.push_tokens where token = p_token and user_id = (select auth.uid());
$$;

revoke execute on function public.register_push_token(text, text) from public, anon;
revoke execute on function public.unregister_push_token(text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;
grant execute on function public.unregister_push_token(text) to authenticated;

do $$ begin
  create extension if not exists pg_net;
exception when others then
  raise notice 'pg_net is not available here: push requests are skipped';
end $$;

create or replace function private.request_push()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_report uuid;
begin
  for v_report in select distinct n.report_id from new_rows n where n.type = 'new_report' and n.report_id is not null loop
    begin
      execute 'select net.http_post(url := $1, body := $2, headers := $3)'
        using 'https://mfrefgdqcivrxugkwikg.supabase.co/functions/v1/push-notify',
              jsonb_build_object('report_id', v_report),
              jsonb_build_object('Content-Type', 'application/json');
    exception when others then
      -- a push that cannot be queued must never block the report
      raise warning 'push request not queued: %', sqlerrm;
    end;
  end loop;
  return null;
end;
$$;

drop trigger if exists notifications_request_push on public.notifications;
create trigger notifications_request_push
  after insert on public.notifications
  referencing new table as new_rows
  for each statement execute function private.request_push();
