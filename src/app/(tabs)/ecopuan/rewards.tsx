// EARTHCARE · Başarılarım: EcoPuan is turned into a badge with a thank-you code. A badge and its code
// buy nothing anywhere (no goods, services or discounts) — keep it that way: the Play Store
// declaration says the app has no financial features.
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop, Text as SvgText } from 'react-native-svg';

import { fetchMyRedemptions, redeemReward } from '@/earthcare/api';
import { ds, softShadow } from '@/earthcare/components/design';
import { LevelLadder, LevelSummary } from '@/earthcare/components/levels';
import { EcHeader, EcNotice, EcScroll, RewardGlyph } from '@/earthcare/components/ui';
import { useEcPoints } from '@/earthcare/points-context';
import { ecErrorText, relativeTime } from '@/earthcare/strings';
import { ec, formatPoints, rewardTints } from '@/earthcare/theme';
import type { Redemption, Reward } from '@/earthcare/types';
import { useRewards } from '@/earthcare/use-rewards';
import { useAuth } from '@/providers/auth';
import { useI18n } from '@/i18n';
import { confirm } from '@/ui/components';
import { glassBg } from '@/ui/mode';

// Information only: these places are shown as a list, not as something EcoPuan or a badge can be spent on.
// No cost, no button, no "use" wording — the Play Store declaration says the app has no financial features.
const LOCAL_PLACES = [
  { icon: 'bicycle', title: 'Bisiklet Kiralama', sub: 'Marmaris Belediyesi', search: 'Bisiklet kiralama Marmaris' },
  { icon: 'cafe', title: 'Halk Cafe', sub: 'Marmaris', search: 'Halk Cafe Marmaris' },
  { icon: 'car', title: 'Otopark', sub: 'Marmaris Belediyesi', search: 'Otopark Marmaris' },
  { icon: 'bread', title: 'Halk Ekmek', sub: 'Marmaris', search: 'Halk Ekmek Marmaris' },
] as const;

/** Shows the place on a map (the phone's map app, or the browser). Nothing is claimed about the place itself. */
function showOnMap(search: string) {
  const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(search)}`;
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.open(url, '_blank', 'noopener');
    return;
  }
  void Linking.openURL(url).catch(() => {});
}

export default function RewardsScreen() {
  const router = useRouter();
  const { userId } = useAuth();
  const { t } = useI18n();
  const { balance, earned, reload } = useEcPoints();
  const { rewards, loading, error: catalogError, reload: reloadRewards } = useRewards();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [codes, setCodes] = useState<Redemption[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadCodes = useCallback(async () => {
    if (!userId) return setCodes([]);
    try {
      setCodes((await fetchMyRedemptions(userId)));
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
      `${reward.title} rozeti için ${reward.cost} EcoPuan kullanılacak ve bir teşekkür kodu oluşacak. Kod hiçbir yerde ürün ya da indirim kazandırmaz. Devam edelim mi?`,
      'Rozeti Al',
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
      <EcHeader variant="sub" title={t('menu.achievements')} titleIcon="ribbon" />

      <EcScroll refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ec.green} />}>
        <Text style={styles.subtitle}>Kazandığın EcoPuan arttıkça rozetin yükselir.</Text>

        {/* the one badge ladder (same on Profil and EcoPuan) */}
        {userId ? <LevelSummary earned={earned} /> : null}
        <LevelLadder earned={userId ? earned : null} />

        {/* coin + balance */}
        <Pressable accessibilityRole="button" accessibilityLabel={`Bakiye: ${userId ? formatPoints(balance) : 'giriş yapılmadı'} EcoPuan. Puan detayları`} onPress={() => router.push(userId ? '/ecopuan/history' : '/auth/sign-in')} style={styles.hero}>
          <Coin size={112} />
          <View style={styles.balancePill}>
            <Text style={styles.balanceValue} accessibilityLiveRegion="polite">
              {userId ? formatPoints(balance) : '—'}
            </Text>
            <Text style={styles.balanceUnit}>EcoPuan</Text>
          </View>
          <Text style={styles.heroLink}>{userId ? 'Puan geçmişini gör ›' : 'Rozet almak için giriş yap ›'}</Text>
        </Pressable>

        {catalogError ? <EcNotice tone="danger" text={catalogError} /> : null}
        {error ? <EcNotice tone="danger" text={error} /> : null}

        <Text style={styles.section}>Teşekkür Kodu Al</Text>
        <View style={styles.list}>
          {loading && rewards.length === 0 ? <ActivityIndicator color={ec.green} style={styles.loader} /> : null}
          {rewards.map((r, i) => {
            const tint = rewardTints[r.icon] ?? rewardTints.bicycle;
            const affordable = balance != null && balance >= r.cost;
            const busy = busyId === r.id;
            const blocked = !!busyId || (!!userId && !affordable);
            return (
              <Pressable
                key={r.id}
                accessibilityRole="button"
                accessibilityLabel={`${r.title}, ${r.cost} EcoPuan. Rozeti al`}
                accessibilityState={{ disabled: blocked }}
                disabled={blocked}
                onPress={() => void create(r)}
                style={({ pressed }) => [styles.row, i > 0 && styles.rowLine, pressed && styles.pressed, userId && !affordable && styles.dim]}>
                <View style={[styles.rowIcon, { backgroundColor: tint.bg }]}>{busy ? <ActivityIndicator color={ds.gradTo} /> : <RewardGlyph icon={r.icon} size={26} />}</View>
                <View style={styles.flex}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {r.title}
                  </Text>
                  <Text style={styles.rowCost}>{formatPoints(r.cost)} EcoPuan</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={ec.muted} />
              </Pressable>
            );
          })}
        </View>

        {codes.length > 0 ? (
          <>
            <Text style={styles.section}>Teşekkür kodlarım</Text>
            {codes.map((c) => (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/ecopuan/redeem/[id]', params: { id: c.id } })}
                style={({ pressed }) => [styles.codeRow, pressed && styles.pressed]}>
                <MaterialCommunityIcons name="qrcode-scan" size={22} color={ds.gradTo} />
                <View style={styles.flex}>
                  <Text style={styles.rowTitle}>{c.reward?.title ?? 'Rozet'}</Text>
                  <Text style={styles.codeMeta}>
                    {c.code} · {relativeTime(c.created_at)}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={ec.muted} />
              </Pressable>
            ))}
          </>
        ) : null}

        <Text style={styles.section}>Marmaris&apos;te çevre dostu noktalar</Text>
        <View style={styles.list}>
          {LOCAL_PLACES.map((p, i) => {
            const tint = rewardTints[p.icon];
            return (
              <Pressable
                key={p.title}
                accessibilityRole="button"
                accessibilityLabel={`${p.title}, ${p.sub}. Haritada göster`}
                onPress={() => showOnMap(p.search)}
                style={({ pressed }) => [styles.row, i > 0 && styles.rowLine, pressed && styles.pressed]}>
                <View style={[styles.rowIcon, { backgroundColor: tint.bg }]}>
                  <RewardGlyph icon={p.icon} size={26} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {p.title}
                  </Text>
                  <Text style={styles.placeSub}>{p.sub}</Text>
                </View>
                <Ionicons name="location-outline" size={20} color={ds.gradTo} />
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.note}>Bir noktaya dokununca haritada gösterilir. Bu liste yalnızca bilgi amaçlıdır. EcoPuan, rozetler ve teşekkür kodları bu noktalarda ürün, hizmet ya da indirim karşılığı değildir.</Text>

        <Pressable accessibilityRole="button" onPress={() => router.push(userId ? '/ecopuan/contribute' : '/auth/sign-in')} style={styles.banner}>
          <Ionicons name="camera" size={26} color="#fff" />
          <Text style={styles.bannerText}>Katkı bildir, daha fazla EcoPuan kazan</Text>
          <Ionicons name="arrow-forward" size={20} color="#fff" />
        </Pressable>
      </EcScroll>
    </View>
  );
}

/** Gold EcoPuan coin with "EC" on it (no leaf). */
function Coin({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <RadialGradient id="ecCoin" cx="38%" cy="32%" r="70%">
          <Stop offset="0" stopColor="#FFF3B0" />
          <Stop offset="0.45" stopColor="#FFCB2F" />
          <Stop offset="1" stopColor="#E59400" />
        </RadialGradient>
      </Defs>
      <Circle cx="50" cy="52" r="44" fill="#C77800" opacity={0.35} />
      <Circle cx="50" cy="49" r="44" fill="url(#ecCoin)" stroke="#F2A900" strokeWidth={2} />
      <Circle cx="50" cy="49" r="34" fill="none" stroke="#FFE27A" strokeWidth={2.5} opacity={0.9} />
      <SvgText x="50" y="60" fontSize="30" fontWeight="900" fill="#B86E00" textAnchor="middle">
        EC
      </SvgText>
    </Svg>
  );
}

const glass = { backgroundColor: glassBg(0.92), borderWidth: 1, borderColor: ds.cardBorder, ...softShadow } as const;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 6, backgroundColor: ds.bgTop },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  titleRow: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  title: { fontSize: 22, fontWeight: '900', color: ds.ink },
  subtitle: { fontSize: 14.5, color: ds.sub, textAlign: 'center', marginTop: -6 },
  hero: { alignItems: 'center', gap: 10, paddingVertical: 8 },
  balancePill: { flexDirection: 'row', alignItems: 'baseline', gap: 6, backgroundColor: ds.gradTo, borderRadius: 0, paddingHorizontal: 22, paddingVertical: 9, ...softShadow },
  balanceValue: { fontSize: 22, fontWeight: '900', color: '#fff' },
  balanceUnit: { fontSize: 14, fontWeight: '700', color: 'rgba(255,255,255,0.88)' },
  heroLink: { fontSize: 13, fontWeight: '700', color: ds.sub },
  list: { borderRadius: 0, overflow: 'hidden', ...glass },
  loader: { padding: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  rowLine: { borderTopWidth: 1, borderTopColor: ds.cardBorder },
  rowIcon: { width: 48, height: 48, borderRadius: 0, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 15, fontWeight: '800', color: ds.ink },
  rowCost: { fontSize: 13, fontWeight: '700', color: ds.gradTo, marginTop: 2 },
  placeSub: { fontSize: 13, color: ec.muted, marginTop: 2 },
  note: { fontSize: 11.5, color: ec.muted, lineHeight: 16 },
  pressed: { opacity: 0.85 },
  dim: { opacity: 0.55 },
  section: { fontSize: 17, fontWeight: '900', color: ds.ink },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 0, ...glass },
  codeMeta: { fontWeight: '400', color: ec.muted, fontSize: 12 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 0, backgroundColor: ds.gradTo, ...softShadow },
  bannerText: { flex: 1, fontSize: 15, fontWeight: '800', color: '#fff' },
});
