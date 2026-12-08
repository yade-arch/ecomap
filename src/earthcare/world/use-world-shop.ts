// The shop behind the tray: server prices, my coin history (get_world_shop) and buying
// (buy_world_item). World Coins only — this file never touches EcoPuan.
import { useCallback, useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';

import { CATALOG, type ItemId, shopErrorText } from './items';
import { useWorldText } from './strings';

export interface CoinTx {
  amount: number;
  kind: 'contribution' | 'purchase' | 'reversal';
  item_id: string | null;
  note: string | null;
  balance_after: number;
  created_at: string;
}

export interface ShopState {
  /** 'outdated': the server still runs the previous shop, which cannot sell these objects */
  status: 'loading' | 'ready' | 'outdated' | 'offline';
  prices: Record<ItemId, number>;
  earn: { report: number; cleanup: number };
  history: CoinTx[];
}

const LIST_PRICES = Object.fromEntries(CATALOG.map((c) => [c.id, c.price])) as Record<ItemId, number>;
const START: ShopState = { status: 'loading', prices: LIST_PRICES, earn: { report: 25, cleanup: 40 }, history: [] };

function normalise(raw: Record<string, unknown>): ShopState {
  const rows = (Array.isArray(raw.items) ? raw.items : []) as Record<string, unknown>[];
  const current = CATALOG.every((c) => rows.some((r) => r.id === c.id));
  const prices = { ...LIST_PRICES };
  if (current) for (const c of CATALOG) prices[c.id] = Number(rows.find((r) => r.id === c.id)?.price) || c.price;
  const earn = (raw.earn ?? {}) as Record<string, unknown>;
  return {
    status: current ? 'ready' : 'outdated',
    prices,
    earn: { report: Number(earn.report) || 25, cleanup: Number(earn.cleanup) || 40 },
    history: (Array.isArray(raw.history) ? raw.history : []) as CoinTx[],
  };
}

async function fetchShop(): Promise<ShopState> {
  const { data, error } = await supabase.rpc('get_world_shop');
  if (error) throw new Error(error.message);
  return normalise((data ?? {}) as Record<string, unknown>);
}

export function useWorldShop(userId: string | null, refreshKey: number) {
  const [shop, setShop] = useState<ShopState>(START);
  const w = useWorldText();

  useEffect(() => {
    let active = true;
    fetchShop()
      .then((next) => {
        if (active) setShop(next);
      })
      .catch(() => {
        if (active) setShop((s) => ({ ...s, status: 'offline' }));
      });
    return () => {
      active = false;
    };
  }, [userId, refreshKey]);

  /** Returns an error text for the user, or null on success. */
  const buy = useCallback(async (id: ItemId): Promise<string | null> => {
    const { error } = await supabase.rpc('buy_world_item', { p_item: id });
    if (error) return shopErrorText(error.message, w);
    try {
      setShop(await fetchShop());
    } catch {
      // bought; the history refreshes next time
    }
    return null;
  }, [w]);

  return { shop, buy };
}
