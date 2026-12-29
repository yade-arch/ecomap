// The citizen's reward QR code: monthly allowance, the one live code and its countdown.
// The database decides everything (price, 15 a month, 90 seconds, single use); this hook only follows it.
import { useCallback, useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';

import { createRewardQr, fetchRewardQrAllowance, fetchRewardQrStatus } from './api';
import type { RewardQr, RewardQrAllowance, RewardQrStatus } from './types';

/** Realtime reports a scan at once; this is the safety net when that connection is down. */
const POLL_MS = 3000;

export function useRewardQr(userId: string | null) {
  const [allowance, setAllowance] = useState<RewardQrAllowance | null>(null);
  const [qr, setQr] = useState<RewardQr | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [outcome, setOutcome] = useState<'used' | 'expired' | null>(null);

  const show = useCallback((next: RewardQr) => {
    setNow(Date.now());
    setOutcome(null);
    // the same code keeps its object, so its timers and live channel are not started twice
    setQr((prev) => (prev?.id === next.id ? prev : next));
  }, []);

  const reload = useCallback(async (): Promise<RewardQr | null> => {
    if (!userId) return null;
    const next = await fetchRewardQrAllowance();
    setAllowance(next);
    if (next.active) show(next.active);
    return next.active;
  }, [userId, show]);

  const create = useCallback(
    async (rewardId: string) => {
      try {
        show(await createRewardQr(rewardId));
      } catch (e) {
        // The answer may have been lost after the points were spent: then the code is there, show it.
        const live = await reload().catch(() => null);
        if (!live) throw e;
        return;
      }
      void reload().catch(() => {});
    },
    [reload, show],
  );

  // Follow the live code until it is read or its time is up; then the QR disappears by itself.
  useEffect(() => {
    if (!qr) return;
    let done = false;
    const finish = (status: 'used' | 'expired') => {
      if (done) return;
      done = true;
      setQr(null);
      setOutcome(status);
      void reload().catch(() => {});
    };
    const onStatus = (status: RewardQrStatus | null | undefined) => {
      if (status === 'used') finish('used');
      else if (status && status !== 'issued') finish('expired');
    };
    const poll = () => fetchRewardQrStatus(qr.id).then(onStatus, () => {});

    const tick = setInterval(() => {
      setNow(Date.now());
      if (Date.now() < qr.endsAt) return;
      clearInterval(tick);
      // it may have been read in the very last moment
      void poll().then(() => finish('expired'));
    }, 250);
    const timer = setInterval(() => void poll(), POLL_MS);
    const channel = supabase
      .channel(`ec-reward-qr-${qr.id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'reward_redemptions', filter: `id=eq.${qr.id}` }, (p) =>
        onStatus((p.new as { status?: RewardQrStatus }).status),
      )
      .subscribe();
    return () => {
      done = true;
      clearInterval(tick);
      clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [qr, reload]);

  const secondsLeft = qr ? Math.max(0, Math.ceil((qr.endsAt - now) / 1000)) : 0;
  return { allowance, qr: secondsLeft > 0 ? qr : null, secondsLeft, outcome, create, reload };
}
