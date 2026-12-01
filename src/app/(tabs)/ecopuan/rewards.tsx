// EARTHCARE · EcoRewards (Ödüller): gold coin hero with the live
// EcoPuan balance and a clean list of rewards. Tapping a reward creates its one-time QR code.
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Stop, Text as SvgText } from 'react-native-svg';

import { fetchMyRedemptions, redeemReward } from '@/earthcare/api';
import { ds, IconTile, softShadow } from '@/earthcare/components/design';
import { useSvgId } from '@/earthcare/components/logos';
import { EcHeader, EcNotice, EcScroll, RewardGlyph } from '@/earthcare/components/ui';
import { useEcPoints } from '@/earthcare/points-context';
import { ecErrorText, relativeTime } from '@/earthcare/strings';
import { ec, formatPoints, rewardTints } from '@/earthcare/theme';
import type { Redemption, Reward } from '@/earthcare/types';
import { useRewards } from '@/earthcare/use-rewards';
import { useAuth } from '@/providers/auth';
import { confirm } from '@/ui/components';

export default function RewardsScreen() {
  const router = useRouter();
  const { userId } = useAuth();
  const { balance, reload } = useEcPoints();
  const { rewards, loading, error: catalogError, reload: reloadRewards } = useRewards();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [codes, setCodes] = useState<Redemption[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadCodes = useCallback(async () => {
    if (!userId) return setCodes([]);
    try {
      setCodes((await fetchMyRedemptions(userId)).filter((r) => r.status === 'issued' && new Date(r.expires_at) > new Date()));
    } catch {
      // the list is a convenience; errors are shown for actions only
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      void loadCodes();
    }, [loadCodes]),
  );

  const create = async (reward: Reward) => {
    if (!userId) return router.push('/auth/sign-in');
    setError(null);
    const ok = await confirm(
      `${reward.title} için ${reward.cost} EcoPuan harcanacak ve tek kullanımlık QR kod oluşacak. Devam edelim mi?`,
      'QR Kod Oluştur',
      'Vazgeç',
    );
    if (!ok) return;
    setBusyId(reward.id);
    try {
      const result = await redeemReward(reward.id);
      void reload();
      router.push({ pathname: '/ecopuan/redeem/[id]', params: { id: result.redemption_id } });
    } catch (e) {
      setError(ecErrorText(e));
    } finally {
      setBusyId(null);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([reload(), reloadRewards(), loadCodes()]);
    setRefreshing(false);
  };

  return (
    <View style={styles.flex}>
      <EcHeader variant="sub" title="EcoRewards" />
      <EcScroll refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ec.green} />}>
        <View style={styles.hero}>
          <Text style={styles.heroSub}>EcoPuan&apos;larını Marmaris hizmetlerinde kullan!</Text>
          <Coin />
          <View style={[styles.balancePill, softShadow]}>
            <Text style={styles.balanceValue} accessibilityLiveRegion="polite">
              {userId ? formatPoints(balance) : '—'}
            </Text>
            <Text style={styles.balanceUnit}>EcoPuan</Text>
          </View>
          {!userId ? <Text style={styles.heroHint}>Ödül almak için giriş yap.</Text> : null}
        </View>

        {catalogError ? <EcNotice tone="danger" text={catalogError} /> : null}
        {error ? <EcNotice tone="danger" text={error} /> : null}
        {loading && rewards.length === 0 ? <ActivityIndicator color={ec.green} /> : null}

        <View style={styles.list}>
          {rewards.map((r) => {
            const tint = rewardTints[r.icon] ?? rewardTints.bicycle;
            const affordable = balance != null && balance >= r.cost;
            const busy = busyId === r.id;
            return (
              <Pressable
                key={r.id}
                accessibilityRole="button"
                accessibilityLabel={`${r.title}, ${r.cost} EcoPuan. QR kod oluştur`}
                accessibilityState={{ disabled: !affordable || !!busyId }}
                disabled={!!busyId || (!!userId && !affordable)}
                onPress={() => void create(r)}
                style={({ pressed }) => [styles.row, pressed && { transform: [{ scale: 0.99 }] }]}>
                <IconTile bg={tint.bg} size={54}>
                  <RewardGlyph icon={r.icon} size={28} />
                </IconTile>
                <View style={styles.flex}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {r.title}
                  </Text>
                  <Text style={styles.rowCost}>
                    <Text style={styles.rowCostNum}>{r.cost}</Text> EcoPuan
                  </Text>
                  {userId && !affordable && balance != null ? <Text style={styles.rowMissing}>{r.cost - balance} EcoPuan daha gerekiyor</Text> : null}
                </View>
                {busy ? <ActivityIndicator color={ds.gradTo} /> : <Ionicons name="chevron-forward" size={22} color={affordable || !userId ? ds.ink : '#B5C5BE'} />}
              </Pressable>
            );
          })}
        </View>

        {codes.length > 0 ? (
          <View style={styles.codes}>
            <Text style={styles.codesTitle}>Kullanıma hazır kodlarım</Text>
            {codes.map((c) => (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/ecopuan/redeem/[id]', params: { id: c.id } })}
                style={({ pressed }) => [styles.codeRow, pressed && { opacity: 0.85 }]}>
                <MaterialCommunityIcons name="qrcode-scan" size={22} color={ds.gradTo} />
                <View style={styles.flex}>
                  <Text style={styles.codeName}>{c.reward?.title ?? 'Ödül'}</Text>
                  <Text style={styles.codeMeta}>
                    {c.code} · {relativeTime(c.created_at)}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={ec.muted} />
              </Pressable>
            ))}
          </View>
        ) : null}
      </EcScroll>
    </View>
  );
}

/** Gold EcoPuan coin. */
function Coin() {
  const gold = useSvgId('gold');
  const rim = useSvgId('rim');
  return (
    <Svg width={170} height={130} viewBox="0 0 170 130">
      <Defs>
        <LinearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FFE680" />
          <Stop offset="0.55" stopColor="#F7C531" />
          <Stop offset="1" stopColor="#E09A12" />
        </LinearGradient>
        <LinearGradient id={rim} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#F0B72A" />
          <Stop offset="1" stopColor="#B87508" />
        </LinearGradient>
      </Defs>
      <Ellipse cx="85" cy="118" rx="44" ry="7" fill="#0f5037" opacity={0.12} />
      <Circle cx="85" cy="64" r="50" fill={`url(#${rim})`} />
      <Circle cx="85" cy="60" r="46" fill={`url(#${gold})`} />
      <Circle cx="85" cy="60" r="36" fill="none" stroke="#FFF3B8" strokeWidth={2.5} opacity={0.8} />
      <SvgText x="85" y="72" fontSize="30" fontWeight="900" fill="#A86A00" textAnchor="middle">EC</SvgText>
    </Svg>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { alignItems: 'center', gap: 6 },
  heroSub: { fontSize: 15, color: ds.sub, fontWeight: '600', textAlign: 'center' },
  heroHint: { fontSize: 13, color: ds.sub },
  balancePill: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    backgroundColor: ds.gradTo,
    borderRadius: 999,
    paddingHorizontal: 26,
    paddingVertical: 10,
    marginTop: -14,
    borderWidth: 3,
    borderColor: '#BFF0D2',
  },
  balanceValue: { color: '#fff', fontWeight: '900', fontSize: 30 },
  balanceUnit: { color: '#E6FFF0', fontWeight: '700', fontSize: 14 },
  list: { gap: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#fff',
    borderRadius: 22,
    padding: 12,
    borderWidth: 1,
    borderColor: ds.cardBorder,
    ...softShadow,
  },
  rowTitle: { fontWeight: '800', color: ds.ink, fontSize: 16.5 },
  rowCost: { color: ds.sub, fontSize: 13.5, marginTop: 2, fontWeight: '600' },
  rowCostNum: { color: ds.gradTo, fontWeight: '900' },
  rowMissing: { color: ec.warning, fontSize: 12, marginTop: 2, fontWeight: '600' },
  codes: { gap: 8, marginTop: 4 },
  codesTitle: { fontWeight: '800', color: ds.ink, fontSize: 15 },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: ds.cardBorder,
  },
  codeName: { fontWeight: '700', color: ds.ink, fontSize: 14 },
  codeMeta: { fontWeight: '400', color: ec.muted, fontSize: 12 },
});
