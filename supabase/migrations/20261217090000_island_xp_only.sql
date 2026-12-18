-- My World: the island's XP and level come ONLY from objects bought and placed with World Coins.
-- Reports and cleanups still earn World Coins and EcoPuan, but no longer raise the island.
-- EcoPuan already paid for a level is kept, and that level is not paid a second time.

create or replace function private.world_xp(w public.user_worlds)
returns integer
language sql immutable set search_path = ''
as $$ select coalesce(w.item_xp, 0) $$;

create or replace function private.world_level_rewards_sync()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_level integer;
  v_points integer;
  v_lv integer;
  v_tx uuid;
begin
  if tg_op = 'UPDATE' and private.world_xp(new) = private.world_xp(old) then
    return null;
  end if;
  v_level := private.world_player_level(private.world_xp(new));
  v_points := greatest(0, private.config_num('world.level_reward', 30))::int;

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
  after insert or update of item_xp on public.user_worlds
  for each row execute function private.world_level_rewards_sync();
