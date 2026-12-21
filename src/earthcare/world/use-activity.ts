// Daily missions and world stats, from the user's own records.
import { useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';

export const WALK_GOAL_KM = 2;
/** estimate used across the app: grams of CO₂ a car would emit per km walked or cycled */
const CO2_G_PER_KM = 120;

export interface Activity {
  /** cleanups submitted today */
  cleanupsToday: number;
  /** of those, with a "before" photo (the "after" photo is always required) */
  photosToday: number;
  /** all walking and bike distance ever logged, metres */
  mobilityM: number;
}

const NONE: Activity = { cleanupsToday: 0, photosToday: 0, mobilityM: 0 };

export function co2Text(mobilityM: number): string {
  const kg = ((mobilityM / 1000) * CO2_G_PER_KM) / 1000;
  return `${kg >= 10 || kg === 0 ? Math.round(kg) : kg.toFixed(1)} kg`;
}

export function useActivity(userId: string | null, refreshKey: number): Activity {
  const [state, setState] = useState<{ userId: string; data: Activity } | null>(null);
  useEffect(() => {
    if (!userId) return;
    let active = true;
    const midnight = new Date();
    midnight.setHours(0, 0, 0, 0);
    void Promise.all([
      supabase.from('cleanup_submissions').select('before_photo_id').eq('activist_id', userId).gte('submitted_at', midnight.toISOString()),
      supabase.from('eco_mobility_logs').select('distance_m').eq('user_id', userId),
    ]).then(([subs, logs]) => {
      if (!active) return;
      const today = (subs.data ?? []) as { before_photo_id: string | null }[];
      const distance = ((logs.data ?? []) as { distance_m: number }[]).reduce((n, l) => n + (l.distance_m ?? 0), 0);
      setState({ userId, data: { cleanupsToday: today.length, photosToday: today.filter((s) => s.before_photo_id).length, mobilityM: distance } });
    });
    return () => {
      active = false;
    };
  }, [userId, refreshKey]);
  return userId && state?.userId === userId ? state.data : NONE;
}
