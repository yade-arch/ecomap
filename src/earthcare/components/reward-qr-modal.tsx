// Reward QR window. Two steps in one Modal: first the confirmation, then the live code with its countdown.
// (One Modal on purpose: iOS cannot open a second one while the first is still closing.)
import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { exactDateTime } from '../strings';
import { ec, rewardTints } from '../theme';
import type { Reward, RewardQr } from '../types';
import { EcNotice, PrimaryButton, RewardGlyph } from './ui';
import { themed } from '@/ui/mode';

/** 90 -> 01:30 */
export function clock(seconds: number): string {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export function RewardQrModal({
  reward,
  qr,
  secondsLeft,
  busy,
  error,
  onConfirm,
  onClose,
}: {
  /** the reward waiting for confirmation */
  reward: Reward | null;
  /** the live code; wins over `reward` */
  qr: RewardQr | null;
  secondsLeft: number;
  busy: boolean;
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const close = () => {
    if (!busy) onClose();
  };
  return (
    <Modal visible={!!(qr || reward)} transparent animationType="fade" onRequestClose={close}>
      <View style={styles.backdrop}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.sheet}>
          {qr ? (
            <LiveCode qr={qr} secondsLeft={secondsLeft} onClose={onClose} />
          ) : reward ? (
            <>
              <Title icon={reward.icon} text={reward.title} />
              <Text style={styles.text}>
                Bu işlem onaylandığında hesabınızdan <Text style={styles.strong}>{reward.cost} puan</Text> düşecektir.
              </Text>
              <View style={styles.warning}>
                <Ionicons name="time-outline" size={22} color={ec.warning} />
                <Text style={styles.warningText}>
                  Emin misiniz? QR kod oluşturulduğu anda <Text style={styles.strong}>1 dakika 30 saniye (90 saniye)</Text> içinde
                  süresi dolacaktır. Kasa/görevli yanında değilseniz onaylamayınız, kodu hemen okutmanız gerekmektedir.
                </Text>
              </View>
              <Text style={styles.small}>Süresi dolan kodun puanı iade edilmez.</Text>
              {error ? <EcNotice tone="danger" text={error} /> : null}
              <PrimaryButton label="Evet / Onayla" icon="checkmark-circle-outline" onPress={onConfirm} loading={busy} disabled={busy} />
              <PrimaryButton label="Vazgeç" tone="outline" onPress={close} disabled={busy} />
            </>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

function Title({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={styles.titleRow}>
      <View style={[styles.icon, { backgroundColor: (rewardTints[icon] ?? rewardTints.cafe).bg }]}>
        <RewardGlyph icon={icon} size={26} />
      </View>
      <Text style={styles.title} accessibilityRole="header">
        {text}
      </Text>
    </View>
  );
}

function LiveCode({ qr, secondsLeft, onClose }: { qr: RewardQr; secondsLeft: number; onClose: () => void }) {
  const last = secondsLeft <= 15;
  return (
    <>
      <Title icon={qr.reward_icon} text={`${qr.reward_title} · ${qr.points_spent} Puan`} />
      <Text style={[styles.clock, last && { color: ec.danger }]} accessibilityRole="timer" accessibilityLabel={`Kalan süre ${secondsLeft} saniye`}>
        {clock(secondsLeft)}
      </Text>
      <View style={styles.qr}>
        <QRCode value={qr.payload} size={252} color="#111111" backgroundColor="#FFFFFF" ecl="L" />
      </View>
      <Text style={styles.created}>Oluşturulma: {exactDateTime(qr.created_at)}</Text>
      <Text style={styles.small}>Kodu görevliye okutun. Okutulduğunda ya da süre dolduğunda bu pencere kendiliğinden kapanır.</Text>
      <Pressable accessibilityRole="button" onPress={onClose} hitSlop={8} style={styles.hide}>
        <Text style={styles.hideText}>Pencereyi gizle (süre işlemeye devam eder)</Text>
      </Pressable>
    </>
  );
}

const styles = themed(() => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: ec.overlay, alignItems: 'center', justifyContent: 'center', padding: 16 },
  scroll: { flexGrow: 0, width: '100%', maxWidth: 420, backgroundColor: ec.card },
  sheet: { padding: 20, gap: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontWeight: '800', fontSize: 19, color: ec.ink },
  text: { fontSize: 15.5, lineHeight: 22, color: ec.text },
  strong: { fontWeight: '800' },
  warning: { flexDirection: 'row', gap: 10, padding: 12, backgroundColor: ec.warningSoft },
  // fixed dark text: the box stays light in dark mode
  warningText: { flex: 1, fontSize: 14, lineHeight: 20, color: '#7C2D12' },
  small: { fontSize: 12.5, lineHeight: 18, color: ec.muted, textAlign: 'center' },
  clock: { fontSize: 44, fontWeight: '900', color: ec.green, textAlign: 'center', fontVariant: ['tabular-nums'] },
  qr: { alignSelf: 'center', padding: 14, backgroundColor: '#FFFFFF' },
  created: { fontSize: 14, fontWeight: '700', color: ec.ink, textAlign: 'center' },
  hide: { alignSelf: 'center', paddingVertical: 6 },
  hideText: { fontSize: 13, fontWeight: '600', color: ec.muted, textDecorationLine: 'underline' },
}));
