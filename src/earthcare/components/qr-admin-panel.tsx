// Belediye Paneli › QR Kodlar: every team member can read codes; municipality admins also see the usage report.
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useAuth } from '@/providers/auth';
import { Chip } from '@/ui/components';

import { fetchRewardQrLog, fetchRewardQrStats, fetchRewardQrUsers } from '../api';
import { ecErrorText, exactDateTime } from '../strings';
import { ec, formatPoints } from '../theme';
import type { RewardQrPeriod, RewardQrStats, RewardQrUser } from '../types';
import { Loading } from './admin';
import { QrScanner } from './qr-scanner';
import { MoreButton, RewardQrLog, usePages } from './reward-qr-log';
import { EcNotice, PrimaryButton } from './ui';
import { themed } from '@/ui/mode';

const PERIODS: { key: RewardQrPeriod; label: string }[] = [
  { key: 'day', label: 'Bugün' },
  { key: 'month', label: 'Bu Ay' },
  { key: 'all', label: 'Toplam' },
];

export function QrAdminPanel() {
  const { access } = useAuth();
  // a new key reads the report again (after a scan, or with the refresh button)
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  const [period, setPeriod] = useState<RewardQrPeriod>('month');
  return (
    <View style={styles.root}>
      <QrScanner onScanned={refresh} />
      {access.is_municipality_admin ? (
        <>
          <View style={styles.head}>
            <Text style={[styles.title, styles.flex]}>QR Kod Kullanım Raporu</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Raporu yenile" onPress={refresh} hitSlop={10}>
              <Ionicons name="refresh" size={22} color={ec.green} />
            </Pressable>
          </View>
          <View style={styles.chips}>
            {PERIODS.map((p) => (
              <Chip key={p.key} label={p.label} selected={period === p.key} onPress={() => setPeriod(p.key)} />
            ))}
          </View>
          <Report key={`${period}-${version}`} period={period} />
        </>
      ) : null}
    </View>
  );
}

function Report({ period }: { period: RewardQrPeriod }) {
  const [stats, setStats] = useState<RewardQrStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'users' | 'log'>('users');
  const [person, setPerson] = useState<RewardQrUser | null>(null);

  useEffect(() => {
    let active = true;
    fetchRewardQrStats(period)
      .then((s) => active && setStats(s))
      .catch((e: unknown) => active && setError(ecErrorText(e)));
    return () => {
      active = false;
    };
  }, [period]);

  const personId = person?.user_id ?? null;
  const loadLog = useCallback((limit: number, offset: number) => fetchRewardQrLog(period, personId, limit, offset), [period, personId]);

  const tiles: [string, number | undefined][] = [
    ['Oluşturulan', stats?.created],
    ['Kullanılan', stats?.used],
    ['Süresi dolan', stats?.expired],
    ['Harcanan puan', stats?.points],
  ];
  return (
    <>
      {error ? <EcNotice tone="danger" text={error} /> : null}
      <View style={styles.tiles}>
        {tiles.map(([label, value]) => (
          <View key={label} style={styles.tile}>
            <Text style={styles.tileValue}>{value == null ? '–' : formatPoints(value)}</Text>
            <Text style={styles.muted}>{label}</Text>
          </View>
        ))}
      </View>

      {person ? (
        <>
          <PrimaryButton label="Tüm kullanıcılar" icon="chevron-back" tone="outline" onPress={() => setPerson(null)} />
          <Text style={styles.title}>
            {person.display_name} · {person.created} QR kod
          </Text>
        </>
      ) : (
        <View style={styles.chips}>
          <Chip label="Kullanıcılar" selected={tab === 'users'} onPress={() => setTab('users')} />
          <Chip label="Tüm işlemler" selected={tab === 'log'} onPress={() => setTab('log')} />
        </View>
      )}
      {!person && tab === 'users' ? (
        <Users period={period} onPick={setPerson} />
      ) : (
        <RewardQrLog load={loadLog} emptyText="Bu dönemde QR kod oluşturulmamış." />
      )}
    </>
  );
}

function Users({ period, onPick }: { period: RewardQrPeriod; onPick: (user: RewardQrUser) => void }) {
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setTerm(search), 300);
    return () => clearTimeout(id);
  }, [search]);
  const load = useCallback((limit: number, offset: number) => fetchRewardQrUsers(period, term, limit, offset), [period, term]);
  const list = usePages(load);
  return (
    <View style={styles.list}>
      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Kullanıcı ara (ad veya şehir)"
        placeholderTextColor={ec.muted}
        style={styles.input}
        accessibilityLabel="Kullanıcı ara"
      />
      {list.error ? <EcNotice tone="danger" text={list.error} /> : null}
      {list.loading ? <Loading /> : null}
      {!list.loading && !list.error && list.rows.length === 0 ? <Text style={styles.muted}>Kayıt bulunamadı.</Text> : null}
      {list.rows.map((u) => (
        <Pressable
          key={u.user_id}
          accessibilityRole="button"
          accessibilityLabel={`${u.display_name}, ${u.created} QR kod. İşlem geçmişini aç`}
          onPress={() => onPick(u)}
          style={({ pressed }) => [styles.user, pressed && { opacity: 0.85 }]}>
          <View style={styles.flex}>
            <Text style={styles.name} numberOfLines={1}>
              {u.display_name}
            </Text>
            <Text style={styles.muted}>
              {u.city ? `${u.city} · ` : ''}
              {u.used} kullanıldı · {u.expired} süresi doldu
            </Text>
            <Text style={styles.muted}>Son: {exactDateTime(u.last_at)}</Text>
          </View>
          <Text style={styles.count}>{u.created}</Text>
          <Ionicons name="chevron-forward" size={18} color={ec.muted} />
        </Pressable>
      ))}
      <MoreButton list={list} />
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  root: { gap: 14 },
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontWeight: '700', color: ec.ink, fontSize: 17 },
  muted: { color: ec.muted, fontSize: 12.5 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flexBasis: '46%', flexGrow: 1, padding: 12, backgroundColor: ec.card, borderWidth: 1, borderColor: ec.line },
  tileValue: { fontWeight: '700', color: ec.header, fontSize: 22 },
  list: { gap: 8 },
  input: { borderWidth: 1, borderColor: ec.line, paddingHorizontal: 12, paddingVertical: 11, fontSize: 14, color: ec.ink, backgroundColor: ec.card },
  user: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, backgroundColor: ec.card, borderWidth: 1, borderColor: ec.line },
  name: { fontWeight: '600', color: ec.ink, fontSize: 14.5 },
  count: { fontWeight: '800', color: ec.green, fontSize: 18 },
}));
