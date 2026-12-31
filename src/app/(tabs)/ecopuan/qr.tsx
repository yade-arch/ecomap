// EcoPuan › QR Kod: 50 EcoPuan become a tea or a coffee with a QR code that lives 90 seconds and works once.
// Separate from the badges (Başarılarım) on purpose: earning a badge never creates a code.
// The rules are in the database (migration 20261229120000).
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { ds, softShadow } from '@/earthcare/components/design';
import { clock, RewardQrModal } from '@/earthcare/components/reward-qr-modal';
import { BalanceCard, EcHeader, EcNotice, EcScroll, PrimaryButton, RewardGlyph } from '@/earthcare/components/ui';
import { useEcPoints } from '@/earthcare/points-context';
import { ecErrorText } from '@/earthcare/strings';
import { ec, formatPoints, rewardTints } from '@/earthcare/theme';
import type { Reward } from '@/earthcare/types';
import { useRewardQr } from '@/earthcare/use-reward-qr';
import { useRewards } from '@/earthcare/use-rewards';
import { useI18n } from '@/i18n';
import { useAuth } from '@/providers/auth';
import { glassBg, themed } from '@/ui/mode';

export default function RewardQrScreen() {
  const router = useRouter();
  const { userId } = useAuth();
  const { t } = useI18n();
  const { balance, lastChange, reload } = useEcPoints();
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
      <EcHeader variant="sub" title={t('menu.qr')} titleIcon="qr-code" />
      <EcScroll refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ec.green} />}>
        {userId ? (
          <BalanceCard balance={balance} flash={lastChange} compact />
        ) : (
          <>
            <EcNotice tone="info" text="QR kod oluşturmak için giriş yap." />
            <PrimaryButton label="Giriş Yap" icon="log-in-outline" onPress={() => router.push('/auth/sign-in')} />
          </>
        )}
        {catalogError ? <EcNotice tone="danger" text={catalogError} /> : null}
        {error && !picked ? <EcNotice tone="danger" text={error} /> : null}
        {!qr && outcome === 'used' ? <EcNotice tone="success" text="QR kodun okutuldu ve kullanıldı. Afiyet olsun!" /> : null}
        {!qr && outcome === 'expired' ? <EcNotice tone="danger" text="QR kodunun süresi doldu ve geçersiz oldu." /> : null}

        <Text style={styles.section}>Ürün Seç</Text>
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

const glass = themed(() => ({ backgroundColor: glassBg(0.92), borderWidth: 1, borderColor: ds.cardBorder, ...softShadow } as const));

const styles = themed(() => StyleSheet.create({
  flex: { flex: 1 },
  list: { borderRadius: 0, overflow: 'hidden', ...glass },
  loader: { padding: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  rowLine: { borderTopWidth: 1, borderTopColor: ds.cardBorder },
  rowIcon: { width: 48, height: 48, borderRadius: 0, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 15, fontWeight: '800', color: ds.ink },
  rowCost: { fontSize: 13, fontWeight: '700', color: ds.gradTo, marginTop: 2 },
  pressed: { opacity: 0.85 },
  dim: { opacity: 0.55 },
  section: { fontSize: 17, fontWeight: '900', color: ds.ink },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 0, ...glass },
  allowance: { fontSize: 14, fontWeight: '800', color: ds.ink },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 0, backgroundColor: ds.gradTo, ...softShadow },
  bannerText: { flex: 1, fontSize: 15, fontWeight: '800', color: '#fff' },
}));
