// Eko-Ulaşım walking tracker: one small store for the whole app.
//  * iOS: today's total comes from the phone's motion history (Pedometer.getStepCountAsync since midnight).
//  * Android: off (see WALK_ENABLED).
// The step count is sent to the server (sync_walk_steps), which decides the EcoPuan and the daily cap.
import { Pedometer } from 'expo-sensors';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/auth';

// Step counting is off on Android: Google Play only allows health features from organisation accounts.
export const WALK_ENABLED = Platform.OS !== 'android';

export interface WalkServerState {
  steps: number;
  distance_m: number;
  points_today: number;
  points_added: number;
  daily_cap: number;
  steps_per_reward: number;
  points_per_reward: number;
  next_reward_steps: number | null;
  co2_saved_g: number;
}

export type WalkPermission = 'checking' | 'unavailable' | 'undetermined' | 'denied' | 'granted';

interface WalkState {
  permission: WalkPermission;
  steps: number;
  server: WalkServerState | null;
  syncing: boolean;
  error: string | null;
}

let state: WalkState = {
  permission: Platform.OS === 'web' || !WALK_ENABLED ? 'unavailable' : 'checking',
  steps: 0,
  server: null,
  syncing: false,
  error: null,
};
const listeners = new Set<() => void>();
function set(patch: Partial<WalkState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

let subscription: { remove: () => void } | null = null;
let lastSynced = -1;

async function readTodayIos(): Promise<number> {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const result = await Pedometer.getStepCountAsync(start, new Date());
  return result.steps;
}

async function startCounting() {
  if (subscription) return;
  try {
    set({ steps: await readTodayIos() });
  } catch {
    // keep the last value
  }
  // Live updates: re-read the total, which already contains the new steps.
  subscription = Pedometer.watchStepCount(() => void refreshSteps());
}

// Re-reads today's total; a newly completed reward step is sent at once instead of at the next minute tick.
async function refreshSteps() {
  try {
    const steps = await readTodayIos();
    const per = state.server?.steps_per_reward ?? 3000;
    const earnedMore = Math.floor(steps / per) > Math.floor(state.steps / per);
    set({ steps });
    if (earnedMore) await syncWalk();
  } catch {
    // keep the last value
  }
}

/** Checks availability and permission without prompting; starts counting if already allowed. */
export async function initWalk() {
  if (Platform.OS === 'web' || !WALK_ENABLED) return set({ permission: 'unavailable' });
  try {
    if (!(await Pedometer.isAvailableAsync())) return set({ permission: 'unavailable' });
    const p = await Pedometer.getPermissionsAsync();
    const permission: WalkPermission = p.granted ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied';
    set({ permission });
    if (p.granted) await startCounting();
  } catch {
    set({ permission: 'unavailable' });
  }
}

/** One-tap permission from the info card. */
export async function requestWalkPermission() {
  try {
    const p = await Pedometer.requestPermissionsAsync();
    set({ permission: p.granted ? 'granted' : 'denied' });
    if (p.granted) {
      await startCounting();
      await syncWalk(true);
    }
  } catch {
    set({ permission: 'unavailable' });
  }
}

/** Sends today's steps; the server returns points, cap and progress. */
export async function syncWalk(force = false) {
  if (state.syncing || (!force && state.steps === lastSynced)) return;
  set({ syncing: true });
  const { data, error } = await supabase.rpc('sync_walk_steps', { p_steps: state.steps });
  if (error) {
    set({ syncing: false, error: error.message });
    return;
  }
  lastSynced = state.steps;
  set({ syncing: false, error: null, server: data as WalkServerState });
}

export function stopWalk() {
  subscription?.remove();
  subscription = null;
}

export function useWalk(): WalkState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

/** Mounted once in the root layout: counts steps while the app is open and syncs every minute. */
export function WalkTracker() {
  const { userId } = useAuth();
  useEffect(() => {
    if (!userId || !WALK_ENABLED) return;
    void initWalk().then(() => syncWalk(true));
    const id = setInterval(() => void syncWalk(), 60_000);
    // Steps taken while the app was in the background are read as soon as it is opened again.
    const app = AppState.addEventListener('change', (next) => {
      if (next === 'active' && state.permission === 'granted') void refreshSteps().then(() => syncWalk());
    });
    return () => {
      clearInterval(id);
      app.remove();
      stopWalk();
    };
  }, [userId]);
  return null;
}
