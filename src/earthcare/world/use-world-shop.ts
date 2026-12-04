// World Shop data: catalogue + my World Coins balance + history (get_world_shop), buying
// (buy_world_item) and choosing an owned sky (set_world_sky). World Coins only — this file never
// touches EcoPuan.
import { useCallback, useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';

import { CATALOG, CATALOG_BY_ID, type ItemCategory, type ItemId, shopErrorText, type SkyTheme } from './items';

export interface ShopItem {
  id: ItemId;
  category: ItemCategory;
  name: string;
  description: string;
  price: number;
  max: number;
  owned: number;
}

export interface CoinTx {
  amount: number;
  kind: 'contribution' | 'purchase' | 'reversal';
  item_id: string | null;
  note: string | null;
  balance_after: number;
  created_at: string;
}

export interface ShopState {
  signedIn: boolean;
  balance: number;
  earn: { report: number; cleanup: number };
  skyTheme: SkyTheme;
  items: ShopItem[];
  history: CoinTx[];
  /** false when the server could not be reached: the catalogue is shown, buying is off */
  live: boolean;
}

const OFFLINE: ShopState = {
  signedIn: false,
  balance: 0,
  earn: { report: 25, cleanup: 40 },
  skyTheme: 'day',
  items: CATALOG.map((c) => ({ id: c.id, category: c.category, name: c.name, description: c.description, price: c.price, max: c.max, owned: 0 })),
  history: [],
  live: false,
};

function normalise(raw: Record<string, unknown>): ShopState {
  const n = (v: unknown) => Number(v ?? 0) || 0;
  const items = (Array.isArray(raw.items) ? raw.items : [])
    .map((x) => x as Record<string, unknown>)
    .filter((x) => typeof x.id === 'string' && x.id in CATALOG_BY_ID)
    .map((x) => ({
      id: x.id as ItemId,
      category: CATALOG_BY_ID[x.id as ItemId].category,
      name: String(x.name ?? CATALOG_BY_ID[x.id as ItemId].name),
      description: String(x.description ?? CATALOG_BY_ID[x.id as ItemId].description),
      price: n(x.price),
      max: n(x.max_quantity) || 1,
      owned: n(x.owned),
    }));
  const earn = (raw.earn ?? {}) as Record<string, unknown>;
  return {
    signedIn: raw.signed_in === true,
    balance: Math.max(0, n(raw.balance)),
    earn: { report: n(earn.report) || 25, cleanup: n(earn.cleanup) || 40 },
    skyTheme: raw.sky_theme === 'sunset' || raw.sky_theme === 'morning' ? raw.sky_theme : 'day',
    items: items.length ? items : OFFLINE.items,
    history: (Array.isArray(raw.history) ? raw.history : []) as CoinTx[],
    live: true,
  };
}

/** Buy one item with World Coins. Returns an error text for the user, or null on success. */
export async function buyWorldItem(id: ItemId): Promise<string | null> {
  const { error } = await supabase.rpc('buy_world_item', { p_item: id });
  return error ? shopErrorText(error.message) : null;
}

export function useWorldShop(open: boolean, userId: string | null) {
  const [shop, setShop] = useState<ShopState>(OFFLINE);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('get_world_shop');
    if (error) throw new Error(error.message);
    return normalise((data ?? {}) as Record<string, unknown>);
  }, []);

  // refresh whenever the shop opens or the account changes
  useEffect(() => {
    if (!open) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (active) setLoading(true);
    });
    load()
      .then((next) => {
        if (active) setShop(next);
      })
      .catch(() => {
        if (active) setShop((s) => ({ ...s, live: false }));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, userId, load]);

  /** Returns an error text for the user, or null on success. */
  const buy = useCallback(
    async (id: ItemId): Promise<string | null> => {
      const err = await buyWorldItem(id);
      if (err) return err;
      try {
        setShop(await load());
      } catch {
        // bought; the list refreshes next time
      }
      return null;
    },
    [load],
  );

  const setSky = useCallback(
    async (theme: SkyTheme): Promise<string | null> => {
      const { error } = await supabase.rpc('set_world_sky', { p_theme: theme });
      if (error) return shopErrorText(error.message);
      setShop((s) => ({ ...s, skyTheme: theme }));
      return null;
    },
    [],
  );

  return { shop, loading, buy, setSky };
}
