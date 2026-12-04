// Live "My World" state for the signed-in user.
//  * Server first: get_my_world() (recomputed from the points ledger, so an AI / municipal approval
//    is reflected immediately).
//  * Realtime: any change to the user's user_worlds row refreshes it.
//  * Persistent: the last good state is cached on the device (localStorage; SQLite-backed on
//    native), so the world reopens at the same level even offline. Without a cache, the profile's
//    counts are used.
//  * Level-up: compared with the level this device last showed, celebrated once.
import { useCallback, useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/auth';

import { CATALOG_BY_ID, type ItemId, type OwnedItems } from './items';
import { elementsFor, type Level, levelFor, type WorldState, worldFromTotal } from './model';

export type WorldSource = 'server' | 'cache' | 'profile' | 'demo';

let channelSeq = 0;
const cacheKey = (uid: string) => `ec.world.${uid}`;
const seenKey = (uid: string) => `ec.world.seen.${uid}`;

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

function normaliseItems(raw: unknown): OwnedItems {
  const out: OwnedItems = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, qty] of Object.entries(raw as Record<string, unknown>)) {
    if (id in CATALOG_BY_ID) out[id as ItemId] = Math.max(0, Number(qty) || 0);
  }
  return out;
}

export function normaliseWorld(raw: Record<string, unknown>): WorldState {
  const n = (v: unknown) => (typeof v === 'number' ? v : Number(v ?? 0) || 0);
  const total = Math.max(0, n(raw.approved_contributions));
  const level = Math.min(4, Math.max(1, n(raw.current_level) || levelFor(total))) as Level;
  return {
    current_level: level,
    approved_contributions: total,
    unlocked_elements: Array.isArray(raw.unlocked_elements) ? raw.unlocked_elements.map(String) : elementsFor(level),
    last_contribution_at: typeof raw.last_contribution_at === 'string' ? raw.last_contribution_at : null,
    last_updated_at: typeof raw.last_updated_at === 'string' ? raw.last_updated_at : null,
    world_coins: Math.max(0, n(raw.world_coins)),
    items: normaliseItems(raw.items),
    sky_theme: raw.sky_theme === 'sunset' || raw.sky_theme === 'morning' ? raw.sky_theme : 'day',
  };
}

async function fetchWorld(): Promise<WorldState> {
  const { data, error } = await supabase.rpc('get_my_world');
  if (error) throw new Error(error.message);
  return normaliseWorld((data ?? {}) as Record<string, unknown>);
}

export function useMyWorld() {
  const { userId, profile } = useAuth();
  const [world, setWorld] = useState<WorldState | null>(null);
  const [source, setSource] = useState<WorldSource>('demo');
  const [levelUp, setLevelUp] = useState<{ level: Level; at: number } | null>(null);

  const accept = useCallback((uid: string, next: WorldState, from: WorldSource) => {
    setWorld(next);
    setSource(from);
    if (from !== 'server') return;
    writeJson(cacheKey(uid), next);
    const seen = readJson<{ level: number }>(seenKey(uid));
    if (seen && next.current_level > seen.level) setLevelUp({ level: next.current_level, at: Date.now() });
    writeJson(seenKey(uid), { level: next.current_level });
  }, []);

  const reload = useCallback(async () => {
    if (!userId) return;
    try {
      accept(userId, await fetchWorld(), 'server');
    } catch {
      // keep what is on screen
    }
  }, [userId, accept]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    // show the cached world instantly, then refresh from the server
    const cached = readJson<WorldState>(cacheKey(userId));
    if (cached) {
      void Promise.resolve().then(() => {
        if (active) accept(userId, normaliseWorld(cached as unknown as Record<string, unknown>), 'cache');
      });
    }
    fetchWorld()
      .then((next) => {
        if (active) accept(userId, next, 'server');
      })
      .catch(() => {
        if (!active || cached || !profile) return;
        // offline and never loaded (or the migration is not applied yet): profile counts
        accept(userId, worldFromTotal((profile.reports_count ?? 0) + (profile.cleans_count ?? 0)), 'profile');
      });
    const channel = supabase
      .channel(`my-world-${userId}-${++channelSeq}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_worlds', filter: `user_id=eq.${userId}` }, () => {
        fetchWorld()
          .then((next) => {
            if (active) accept(userId, next, 'server');
          })
          .catch(() => {});
      })
      .subscribe();
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
    // profile is only the last-resort fallback; the subscription must not restart for it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, accept]);

  const shown: WorldState = userId && world ? world : worldFromTotal(0);
  return {
    world: shown,
    source: userId ? source : ('demo' as const),
    isDemo: !userId,
    levelUp,
    dismissLevelUp: () => setLevelUp(null),
    reload,
  };
}
