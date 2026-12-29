// EARTHCARE · Başarılarım: the badge ladder, and EcoPuan spent on a tea or a coffee with a QR code that
// lives 90 seconds and works once. The rules are in the database (migration 20261229120000).
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop, Text as SvgText } from 'react-native-svg';

import { ds, softShadow } from '@/earthcare/components/design';
import { LevelLadder, LevelSummary } from '@/earthcare/components/levels';
import { clock, RewardQrModal } from '@/earthcare/components/reward-qr-modal';
import { EcHeader, EcNotice, EcScroll, RewardGlyph } from '@/earthcare/components/ui';
import { useEcPoints } from '@/earthcare/points-context';
import { ecErrorText } from '@/earthcare/strings';
import { ec, formatPoints, rewardTints } from '@/earthcare/theme';
import type { Reward } from '@/earthcare/types';
import { useRewardQr } from '@/earthcare/use-reward-qr';
import { useRewards } from '@/earthcare/use-rewards';
import { useAuth } from '@/providers/auth';
import { useI18n } from '@/i18n';
import { glassBg } from '@/ui/mode';

// Other municipal reward ideas, shown only so people can see it is being worked on. It is NOT active:
// no press, no cost, no "use" wording and no promise.
const MUNICIPAL_IDEAS = [
  { icon: 'bicycle', title: 'muniRewards.bike' },
  { icon: 'car', title: 'muniRewards.parking' },
  { icon: 'bread', title: 'muniRewards.bread' },
] as const;

export default function RewardsScreen() {
  const router = useRouter();
  const { userId } = useAuth();
  const { t } = useI18n();
  const { balance, earned, reload } = useEcPoints();
  const { rewards, loading, error: catalogError, reload: reloadRewards } = useRewards();
  const { allowance, qr, secondsLeft, outcome, create, reload: reloadQr } = useRewardQr(userId);
  const [picked, setPicked] = useState<Reward | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const limitReached = allowance?.remaining === 0;

  useFocusEffect(
    useCallback(() => {
      void reloadQr().catch(() => {});
    }, [reloadQr]),
  );

  // Only opens the confirmation; nothing is spent before "Evet / Onayla".
  const pick = (reward: Reward) => {
    if (!userId) return router.push('/auth/sign-in');
    setError(null);
    if (qr) return setQrOpen(true);
    setPicked(reward);
  };

  const confirmPick = async () => {
    if (!picked || busy) return;
    setBusy(true);
    setError(null);
    try {
      await create(picked.id);
      setQrOpen(true);
      setPicked(null);
      void reload();
    } catch (e) {
      setError(ecErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  const closeModal = () => {
    setPicked(null);
    setQrOpen(false);
    setError(null);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([reload(), reloadRewards(), reloadQr().catch(() => {})]);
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
          <Text style={styles.heroLink}>{userId ? 'Puan geçmişini gör ›' : 'Ödül almak için giriş yap ›'}</Text>
        </Pressable>

        {catalogError ? <EcNotice tone="danger" text={catalogError} /> : null}
        {error && !picked ? <EcNotice tone="danger" text={error} /> : null}
        {!qr && outcome === 'used' ? <EcNotice tone="success" text="QR kodun okutuldu ve kullanıldı. Afiyet olsun!" /> : null}
        {!qr && outcome === 'expired' ? <EcNotice tone="danger" text="QR kodunun süresi doldu ve geçersiz oldu." /> : null}

        <Text style={styles.section}>QR Kod ile Ödül Al</Text>
        {qr ? (
          <Pressable accessibilityRole="button" onPress={() => setQrOpen(true)} style={styles.banner}>
            <Ionicons name="qr-code" size={26} color="#fff" />
            <Text style={styles.bannerText}>
              {qr.reward_title} kodun geçerli: {clock(secondsLeft)}. Göster
            </Text>
            <Ionicons name="arrow-forward" size={20} color="#fff" />
          </Pressable>
        ) : null}
        {userId && allowance ? (
          <Text style={styles.allowance}>
            Kalan Aylık Kullanım Hakkı: {allowance.remaining}/{allowance.monthly_limit}
          </Text>
        ) : null}
        {limitReached ? <EcNotice tone="danger" text={ecErrorText({ code: 'monthly_limit_reached' })} /> : null}
        <View style={styles.list}>
          {loading && rewards.length === 0 ? <ActivityIndicator color={ec.green} style={styles.loader} /> : null}
          {rewards.map((r, i) => {
            const tint = rewardTints[r.icon] ?? rewardTints.bicycle;
            // a live code can always be reopened; the database checks both rules again
            const blocked = !!userId && !qr && (limitReached || balance == null || balance < r.cost);
            return (
              <Pressable
                key={r.id}
                accessibilityRole="button"
                accessibilityLabel={`${r.title}, ${r.cost} puan. QR kod oluştur`}
                accessibilityState={{ disabled: blocked }}
                disabled={blocked}
                onPress={() => pick(r)}
                style={({ pressed }) => [styles.row, i > 0 && styles.rowLine, pressed && styles.pressed, blocked && styles.dim]}>
                <View style={[styles.rowIcon, { backgroundColor: tint.bg }]}>
                  <RewardGlyph icon={r.icon} size={26} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {r.title}
                  </Text>
                  <Text style={styles.rowCost}>{formatPoints(r.cost)} Puan</Text>
                </View>
                <Ionicons name="qr-code-outline" size={20} color={ec.muted} />
              </Pressable>
            );
          })}
        </View>

        {userId ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/ecopuan/history', params: { tab: 'qr' } })}
            style={({ pressed }) => [styles.codeRow, pressed && styles.pressed]}>
            <Ionicons name="time-outline" size={22} color={ds.gradTo} />
            <Text style={[styles.rowTitle, styles.flex]}>QR Kod Geçmişi</Text>
            <Ionicons name="chevron-forward" size={18} color={ec.muted} />
          </Pressable>
        ) : null}

        {/* passive on purpose: plain views, nothing to tap */}
        <View style={styles.ideaHead}>
          <Text style={[styles.section, styles.flex]}>{t('muniRewards.title')}</Text>
          <Text style={styles.ideaBadge}>{t('muniRewards.badge')}</Text>
        </View>
        <View style={styles.list}>
          {MUNICIPAL_IDEAS.map((p, i) => (
            <View key={p.title} style={[styles.row, i > 0 && styles.rowLine, styles.dim]}>
              <View style={[styles.rowIcon, { backgroundColor: rewardTints[p.icon].bg }]}>
                <RewardGlyph icon={p.icon} size={26} />
              </View>
              <Text style={[styles.rowTitle, styles.flex]}>{t(p.title)}</Text>
              <Ionicons name="lock-closed-outline" size={20} color={ec.muted} />
            </View>
          ))}
        </View>
        <Text style={styles.note}>{t('muniRewards.note')}</Text>

        <Pressable accessibilityRole="button" onPress={() => router.push(userId ? '/ecopuan/contribute' : '/auth/sign-in')} style={styles.banner}>
          <Ionicons name="camera" size={26} color="#fff" />
          <Text style={styles.bannerText}>Katkı bildir, daha fazla EcoPuan kazan</Text>
          <Ionicons name="arrow-forward" size={20} color="#fff" />
        </Pressable>
      </EcScroll>
      <RewardQrModal
        reward={picked}
        qr={qrOpen ? qr : null}
        secondsLeft={secondsLeft}
        busy={busy}
        error={error}
        onConfirm={() => void confirmPick()}
        onClose={closeModal}
      />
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
  ideaHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ideaBadge: { fontSize: 11.5, fontWeight: '800', color: ds.sub, borderWidth: 1, borderColor: ds.cardBorder, backgroundColor: glassBg(0.92), paddingHorizontal: 8, paddingVertical: 4 },
  note: { fontSize: 11.5, color: ec.muted, lineHeight: 16 },
  pressed: { opacity: 0.85 },
  dim: { opacity: 0.55 },
  section: { fontSize: 17, fontWeight: '900', color: ds.ink },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 0, ...glass },
  allowance: { fontSize: 14, fontWeight: '800', color: ds.ink },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 0, backgroundColor: ds.gradTo, ...softShadow },
  bannerText: { flex: 1, fontSize: 15, fontWeight: '800', color: '#fff' },
});
