-- Phone push for EVERY notification, not only "new_report".
-- Deploy the push-notify function first (it understands both the old and the new request).

-- nothing written before this migration is ever pushed
update public.notifications set pushed_at = created_at where pushed_at is null;

-- Expo's ticket ids, so the server can later ask whether Google/Apple accepted each push
create table if not exists public.push_tickets (
  ticket_id text primary key,
  token text not null,
  created_at timestamptz not null default now()
);
create index if not exists push_tickets_created_idx on public.push_tickets (created_at);
alter table public.push_tickets enable row level security;
revoke all on public.push_tickets from anon, authenticated;
grant all on public.push_tickets to service_role;

-- pg_net sends after commit, in the background: the insert never waits for it
create or replace function private.request_push()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_ids jsonb;
begin
  begin
    for v_ids in
      select jsonb_agg(x.id) from (select n.id, (row_number() over () - 1) / 500 as part from new_rows n) x group by x.part
    loop
      execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 30000)'
        using 'https://mfrefgdqcivrxugkwikg.supabase.co/functions/v1/push-notify',
              jsonb_build_object('notification_ids', v_ids),
              jsonb_build_object('Content-Type', 'application/json');
    end loop;
  exception when others then
    -- a push that cannot be queued must never block the action that caused it
    raise warning 'push request not queued: %', sqlerrm;
  end;
  return null;
end;
$$;
