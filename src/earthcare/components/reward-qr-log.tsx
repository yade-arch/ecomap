// Reward QR records as plain text (citizen history and municipality report).
// Rows are not pressable and carry no code: an old QR can never be opened again.
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ecErrorText, exactDateTime, QR_STATUS_LABEL } from '../strings';
import { ec, rewardTints } from '../theme';
import type { RewardQrHistoryItem, RewardQrLogEntry, RewardQrStatus } from '../types';
import { Loading } from './admin';
import { EcNotice, PrimaryButton, RewardGlyph } from './ui';
import { themed } from '@/ui/mode';

const PAGE = 30;
const STATUS_COLOR: Record<RewardQrStatus, string> = themed(() => ({ issued: ec.info, used: ec.green, expired: ec.danger, cancelled: ec.muted }));

/**
 * Loads a list page by page. `load` must keep its identity while the filter is the same;
 * a new `load` starts again from the first page.
 */
export function usePages<T>(load: (limit: number, offset: number) => Promise<T[]>) {
  const [state, setState] = useState<{ source: unknown; rows: T[]; more: boolean; error: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    load(PAGE, 0)
      .then((rows) => active && setState({ source: load, rows, more: rows.length === PAGE, error: null }))
      .catch((e: unknown) => active && setState({ source: load, rows: [], more: false, error: ecErrorText(e) }));
    return () => {
      active = false;
    };
  }, [load, version]);

  const current = state?.source === load ? state : null;
  const loadMore = async () => {
    if (!current || busy) return;
    setBusy(true);
    try {
      const next = await load(PAGE, current.rows.length);
      setState((s) => (s === current ? { ...s, rows: [...s.rows, ...next], more: next.length === PAGE, error: null } : s));
    } catch (e) {
      setState((s) => (s === current ? { ...s, error: ecErrorText(e) } : s));
    } finally {
      setBusy(false);
    }
  };
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { rows: current?.rows ?? [], more: !!current?.more, error: current?.error ?? null, loading: !current, busy, loadMore, reload };
}

export function MoreButton({ list }: { list: { more: boolean; busy: boolean; loadMore: () => Promise<void> } }) {
  return list.more ? <PrimaryButton label="Daha fazla göster" tone="outline" loading={list.busy} onPress={() => void list.loadMore()} /> : null;
}

export function RewardQrLog<T extends RewardQrHistoryItem | RewardQrLogEntry>({
  load,
  emptyText,
}: {
  load: (limit: number, offset: number) => Promise<T[]>;
  emptyText: string;
}) {
  const list = usePages(load);
  return (
    <View style={styles.list}>
      {list.error ? <EcNotice tone="danger" text={list.error} /> : null}
      {list.loading ? <Loading /> : null}
      {!list.loading && !list.error && list.rows.length === 0 ? <Text style={styles.empty}>{emptyText}</Text> : null}
      {list.rows.map((row) => (
        <View key={row.id} style={styles.item}>
          <View style={[styles.icon, { backgroundColor: (rewardTints[row.reward_icon] ?? rewardTints.cafe).bg }]}>
            <RewardGlyph icon={row.reward_icon} size={20} />
          </View>
          <View style={styles.flex}>
            {'user_id' in row ? <Text style={styles.title}>{row.user_name ?? 'Silinmiş kullanıcı'}</Text> : null}
            <Text style={'user_id' in row ? styles.meta : styles.title}>
              {row.reward_title} · {row.points_spent} Puan
            </Text>
            <Text style={styles.meta}>Oluşturulma: {exactDateTime(row.created_at)}</Text>
            {row.used_at ? (
              <Text style={styles.meta}>
                Kullanım: {exactDateTime(row.used_at)}
                {'used_by_name' in row && row.used_by_name ? ` · Okutan: ${row.used_by_name}` : ''}
              </Text>
            ) : null}
          </View>
          <Text style={[styles.status, { color: STATUS_COLOR[row.status] }]}>{QR_STATUS_LABEL[row.status]}</Text>
        </View>
      ))}
      <MoreButton list={list} />
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  flex: { flex: 1 },
  list: { gap: 8 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, backgroundColor: ec.card, borderWidth: 1, borderColor: ec.line },
  icon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: '600', color: ec.ink, fontSize: 13.5 },
  meta: { color: ec.muted, fontSize: 12 },
  status: { fontWeight: '700', fontSize: 12.5 },
  empty: { color: ec.muted, textAlign: 'center', paddingVertical: 12 },
}));
