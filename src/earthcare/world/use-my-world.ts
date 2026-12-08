// Live "My World" state for the signed-in user.
//  * Server first: get_my_world() (recomputed from the points ledger, so an AI / municipal approval
//    is reflected immediately; a new level is paid in EcoPuan there too).
//  * Realtime: any change to the user's user_worlds row refreshes it.
//  * Persistent: the last good state is cached on the device, so the island reopens even offline.
//    Without a cache, the profile's counts are used.
//  * Level-up: compared with the level this device last showed, celebrated once.
import { useCallback, useEffect, useRef, useState } from 'react';

import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/auth';

import { CATALOG_BY_ID, type ItemId, type OwnedItems } from './items';
import { playerLevel, type WorldState, worldFromTotal } from './model';

export interface LevelUp {
  level: number;
  /** EcoPuan the new levels paid (0 when the server does not pay yet) */
  points: number;
}

let channelSeq = 0;
const cacheKey = (uid: string) => `ec.island.${uid}`;
const seenKey = (uid: string) => `ec.island.level.${uid}`;

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage unavailable: still works online
  }
}

/** XP from objects, as this device last saw it (for the level shown outside My World). */
export function cachedItemXp(uid: string | null | undefined): number {
  return uid ? Math.max(0, Number(readJson<Partial<WorldState>>(cacheKey(uid))?.item_xp ?? 0) || 0) : 0;
}

export function normaliseWorld(raw: Record<string, unknown>): WorldState {
  const n = (v: unknown) => Math.max(0, Number(v ?? 0) || 0);
  const items: OwnedItems = {};
  for (const [id, qty] of Object.entries((raw.items ?? {}) as Record<string, unknown>)) {
    if (Object.hasOwn(CATALOG_BY_ID, id)) items[id as ItemId] = n(qty);
  }
  return { approved_contributions: n(raw.approved_contributions), item_xp: n(raw.item_xp), world_coins: n(raw.world_coins), items, level_reward_points: n(raw.level_reward_points) };
}

async function fetchWorld(): Promise<WorldState> {
  const { data, error } = await supabase.rpc('get_my_world');
  if (error) throw new Error(error.message);
  return normaliseWorld((data ?? {}) as Record<string, unknown>);
}

export function useMyWorld() {
  const { userId, profile, refresh } = useAuth();
  const [state, setState] = useState<{ uid: string; world: WorldState } | null>(null);
  const [levelUp, setLevelUp] = useState<LevelUp | null>(null);
  // `refresh` changes identity with every profile load; the subscription must not restart for that
  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  const accept = useCallback((uid: string, next: WorldState, fromServer: boolean) => {
    setState({ uid, world: next });
    if (!fromServer) return;
    writeJson(cacheKey(uid), next);
    const level = playerLevel(next.approved_contributions, next.item_xp).level;
    const seen = readJson<number>(seenKey(uid));
    if (seen !== null && level > seen) {
      setLevelUp({ level, points: (level - seen) * next.level_reward_points });
      // the EcoPuan balance shown elsewhere has changed too
      if (next.level_reward_points) void refreshRef.current();
    }
    writeJson(seenKey(uid), level);
  }, []);

  const reload = useCallback(async () => {
    if (!userId) return;
    try {
      accept(userId, await fetchWorld(), true);
    } catch {
      // keep what is on screen
    }
  }, [userId, accept]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    // show the cached island at once, then refresh from the server
    const cached = readJson<Record<string, unknown>>(cacheKey(userId));
    if (cached) {
      void Promise.resolve().then(() => {
        if (active) accept(userId, normaliseWorld(cached), false);
      });
    }
    const pull = () =>
      fetchWorld().then((next) => {
        if (active) accept(userId, next, true);
      });
    pull().catch(() => {
      if (!active || cached || !profile) return;
      // offline and never loaded: the profile's counts
      accept(userId, worldFromTotal((profile.reports_count ?? 0) + (profile.cleans_count ?? 0)), false);
    });
    const channel = supabase
      .channel(`my-world-${userId}-${++channelSeq}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_worlds', filter: `user_id=eq.${userId}` }, () => {
        pull().catch(() => {});
      })
      .subscribe();
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
    // profile is only the last-resort fallback; the subscription must not restart for it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, accept]);

  return {
    world: userId && state?.uid === userId ? state.world : worldFromTotal(0),
    levelUp,
    dismissLevelUp: () => setLevelUp(null),
    reload,
  };
}
