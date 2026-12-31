// Desk staff: read a citizen's reward QR with the camera, or with a barcode reader that types into the field.
// The database accepts each code once and only within its 90 seconds; this screen shows its answer.
import { type BarcodeScanningResult, CameraView, useCameraPermissions } from 'expo-camera';
import { useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { scanRewardQr } from '../api';
import { ecErrorText, exactDateTime } from '../strings';
import { ec } from '../theme';
import type { RewardQrScan } from '../types';
import { Loading } from './admin';
import { EcNotice, PrimaryButton } from './ui';
import { themed } from '@/ui/mode';

const REFUSED: Record<Exclude<RewardQrScan['status'], 'used'>, string> = {
  already_used: 'REDDEDİLDİ: Bu kod daha önce kullanılmış.',
  expired: 'REDDEDİLDİ: Kodun 90 saniyelik süresi dolmuş.',
  cancelled: 'REDDEDİLDİ: Bu kod iptal edilmiş.',
  invalid: 'REDDEDİLDİ: Bu geçerli bir EarthCare kodu değil.',
};

export function QrScanner({ onScanned }: { onScanned?: () => void }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [typed, setTyped] = useState('');
  const [result, setResult] = useState<RewardQrScan | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The camera reports the same code many times a second; only the first one is sent.
  const locked = useRef(false);

  const submit = async (payload: string) => {
    if (locked.current || !payload.trim()) return;
    locked.current = true;
    setOpen(false);
    setBusy(true);
    setResult(null);
    setError(null);
    try {
      setResult(await scanRewardQr(payload));
      onScanned?.();
    } catch (e) {
      setError(ecErrorText(e));
    } finally {
      setTyped('');
      setBusy(false);
      locked.current = false;
    }
  };

  const openCamera = async () => {
    setResult(null);
    setError(null);
    const answer = permission?.granted ? permission : await requestPermission();
    if (answer.granted) setOpen(true);
    else setError(ecErrorText({ code: 'camera_denied' }));
  };

  return (
    <View style={styles.box}>
      <Text style={styles.title}>QR Kod Okut</Text>
      {open ? (
        <CameraView
          style={styles.camera}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={(e: BarcodeScanningResult) => void submit(e.data)}
          onMountError={() => {
            setOpen(false);
            setError('Kamera açılamadı.');
          }}
        />
      ) : null}
      {busy ? <Loading /> : null}
      {result?.accepted ? (
        <View style={styles.accepted} accessibilityRole="alert">
          <Text style={styles.acceptedTitle}>ONAYLANDI: {result.reward_title}</Text>
          <Text style={styles.acceptedText}>
            {result.user_name}
            {result.used_at ? ` · ${exactDateTime(result.used_at)}` : ''}
          </Text>
        </View>
      ) : null}
      {result && result.status !== 'used' ? <EcNotice tone="danger" text={REFUSED[result.status]} /> : null}
      {error ? <EcNotice tone="danger" text={error} /> : null}
      <PrimaryButton
        label={open ? 'Kamerayı Kapat' : result ? 'Sıradaki Kodu Okut' : 'Kamerayla Okut'}
        icon={open ? 'close' : 'qr-code-outline'}
        tone={open ? 'outline' : 'green'}
        disabled={busy}
        onPress={() => (open ? setOpen(false) : void openCamera())}
      />
      <TextInput
        value={typed}
        onChangeText={setTyped}
        onSubmitEditing={() => void submit(typed)}
        submitBehavior="submit"
        editable={!busy}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="veya barkod okuyucuyla buraya okut"
        placeholderTextColor={ec.muted}
        style={styles.input}
        accessibilityLabel="Barkod okuyucu alanı"
      />
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  box: { gap: 10, padding: 14, backgroundColor: ec.card, borderWidth: 1, borderColor: ec.line },
  title: { fontWeight: '700', color: ec.ink, fontSize: 15 },
  camera: { width: '100%', maxWidth: 420, aspectRatio: 1, alignSelf: 'center', overflow: 'hidden' },
  accepted: { padding: 16, gap: 4, backgroundColor: ec.green },
  acceptedTitle: { fontSize: 20, fontWeight: '900', color: ec.white },
  acceptedText: { fontSize: 13.5, fontWeight: '600', color: ec.white },
  input: { borderWidth: 1, borderColor: ec.line, paddingHorizontal: 12, paddingVertical: 11, fontSize: 14, color: ec.ink, backgroundColor: ec.bg },
}));
