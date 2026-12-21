-- EcoMap 12: safer report chats.
--   * Messages from people you blocked are no longer shown to you (user_blocks existed, unused).
--   * Moderators close content reports; for a reported chat message they can hide it.

drop policy if exists "Signed-in users read messages in rooms they can see" on public.chat_messages;
create policy "Signed-in users read messages in rooms they can see"
  on public.chat_messages for select to authenticated
  using (
    (deleted_at is null or (select private.is_moderator()))
    and exists (select 1 from public.report_chat_rooms rm where rm.id = room_id)
    and not exists (select 1 from public.user_blocks b
                    where b.blocker_id = (select auth.uid()) and b.blocked_id = sender_id)
  );

create or replace function public.resolve_content_report(p_id uuid, p_hide boolean)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  r public.content_reports;
begin
  if not (select private.is_moderator()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into r from public.content_reports c where c.id = p_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_hide and r.target_type = 'chat_message' then
    update public.chat_messages m set deleted_at = coalesce(m.deleted_at, now()) where m.id = r.target_id;
  end if;
  update public.content_reports c
  set status = case when p_hide then 'resolved' else 'dismissed' end,
      resolved_by = (select auth.uid()), resolved_at = now()
  where c.id = p_id;
  return jsonb_build_object('status', 'ok');
end;
$$;

revoke all on function public.resolve_content_report(uuid, boolean) from public, anon;
grant execute on function public.resolve_content_report(uuid, boolean) to authenticated;
