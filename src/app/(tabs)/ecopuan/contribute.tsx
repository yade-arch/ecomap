// EARTHCARE · Çevresel Katkı Bildir screen.
// Four steps: 1 Fotoğraf (before photo) · 2 Konum · 3 Detay (category + after photo) · 4 Gönder.
// Before photo -> pollution report (AI check); after photo -> cleanup submission on that report.
// Points are granted by the existing server flow once the cleanup is verified (AI or moderator).
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { type ComponentProps, useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { ds, GradientButton, softShadow, SoftCard, Steps } from '@/earthcare/components/design';
import { EcHeader, EcNotice, EcScroll, PrimaryButton } from '@/earthcare/components/ui';
import { useEcPoints } from '@/earthcare/points-context';
import { ecErrorText } from '@/earthcare/strings';
import { ec } from '@/earthcare/theme';
import { useI18n } from '@/i18n';
import { setReportCategory, submitCleanup, submitReport } from '@/lib/api';
import { type Coords, describePlace, getCurrentCoords, type Place } from '@/lib/geo';
import { type PickedPhoto, pickPhoto, uploadPhoto } from '@/lib/photo';
import type { Severity } from '@/lib/types';
import { useAuth } from '@/providers/auth';

type Slot = 'before' | 'after';
type Mci = ComponentProps<typeof MaterialCommunityIcons>['name'];

interface Outcome {
  tone: 'success' | 'info' | 'danger';
  text: string;
  reportId?: string | null;
}

interface Detected {
  category: string | null;
  severity: Severity | null;
  hazardous: boolean;
}

const CATEGORIES: { key: string; label: string; icon: Mci; type: string | null }[] = [
  { key: 'garbage', label: 'Çöp / Atık', icon: 'trash-can-outline', type: 'garbage' },
  { key: 'debris', label: 'Moloz', icon: 'dump-truck', type: 'debris' },
  { key: 'water', label: 'Su Kirliliği', icon: 'water-alert-outline', type: 'stream' },
  { key: 'other', label: 'Diğer', icon: 'plus-circle-outline', type: null },
];

const STEP_LABELS = ['Fotoğraf', 'Konum', 'Detay', 'Gönder'];

export default function ContributeScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const { userId } = useAuth();
  const { reload } = useEcPoints();
  const [step, setStep] = useState(1);
  const [before, setBefore] = useState<PickedPhoto | null>(null);
  const [after, setAfter] = useState<PickedPhoto | null>(null);
  const [category, setCategory] = useState<string>('garbage');
  const [coords, setCoords] = useState<Coords | null>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const [locating, setLocating] = useState(!!userId);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [detected, setDetected] = useState<Detected | null>(null);

  const applyCoords = useCallback(async (found: Coords | null) => {
    setCoords(found);
    setLocating(false);
    if (found) setPlace(await describePlace(found));
    else setError('Konumunu alamadık. Konum iznini açıp tekrar dene.');
  }, []);

  const locate = async () => {
    setLocating(true);
    setError(null);
    await applyCoords(await getCurrentCoords());
  };

  // Location is read once when the screen opens (refresh with "Konumu yenile").
  useEffect(() => {
    if (!userId) return;
    let active = true;
    void getCurrentCoords().then((found) => {
      if (active) void applyCoords(found);
    });
    return () => {
      active = false;
    };
  }, [userId, applyCoords]);

  // Live camera only: the gallery is never offered (prevents downloaded or AI-made photos).
  const pick = async (slot: Slot) => {
    setError(null);
    try {
      const photo = await pickPhoto();
      if (photo) (slot === 'before' ? setBefore : setAfter)(photo);
    } catch (e) {
      setError(ecErrorText(e));
    }
  };

  const canContinue = step === 1 ? !!before : step === 2 ? !!coords : step === 3 ? !!after : false;

  const next = () => {
    if (!userId) return router.push('/auth/sign-in');
    if (!canContinue) {
      setError(step === 1 ? 'Önce kirli alanın fotoğrafını çek.' : step === 2 ? 'Konumun lazım. "Konumu yenile"ye dokun.' : 'Temizledikten sonraki fotoğrafı çek.');
      return;
    }
    setError(null);
    setStep((s) => Math.min(4, s + 1));
  };

  const reset = () => {
    setBefore(null);
    setAfter(null);
    setOutcome(null);
    setDetected(null);
    setError(null);
    setStep(1);
  };

  const send = async () => {
    if (!userId) return router.push('/auth/sign-in');
    if (!before || !after || !coords) return setError('Fotoğraflar ve konum tamam olmalı.');
    const cat = CATEGORIES.find((c) => c.key === category) ?? CATEGORIES[0];
    setBusy(true);
    setError(null);
    setOutcome(null);
    setDetected(null);
    try {
      setProgress('Öncesi fotoğrafı yükleniyor…');
      const beforePath = await uploadPhoto(before, 'report-photos', userId);
      setProgress('Yapay zekâ kirliliği analiz ediyor…');
      const report = await submitReport({
        photoPath: beforePath,
        latitude: coords.latitude,
        longitude: coords.longitude,
        address: place?.address ?? null,
        city: place?.city ?? null,
        country: place?.country ?? null,
        description: `EARTHCARE çevresel katkı · ${cat.label}`,
        userSeverity: 'medium',
      });
      setDetected({ category: report.category ?? null, severity: report.severity ?? null, hazardous: !!report.hazardous });

      if (report.status === 'not_pollution' || report.status === 'unclear') {
        setOutcome({
          tone: 'danger',
          text:
            report.status === 'unclear'
              ? 'Öncesi fotoğrafı net değil. Kirliliği net gösteren yeni bir fotoğraf çek.'
              : 'Öncesi fotoğrafında çevre kirliliği tespit edilmedi.',
        });
        return;
      }
      const reportId = report.report_id ?? null;
      if (!reportId) throw new Error(report.status);
      // the chosen category helps route the report; a failure here never blocks the contribution
      void setReportCategory(reportId, 'environment', cat.type).catch(() => {});

      if (report.status === 'pending_review') {
        setOutcome({
          tone: 'info',
          reportId,
          text: 'Bildirimin alındı, yetkililer inceliyor. Onaylanınca sonrası fotoğrafını bildirim sayfasından ekleyebilirsin.',
        });
        return;
      }

      setProgress('Sonrası fotoğrafı yükleniyor…');
      const afterPath = await uploadPhoto(after, 'cleanup-photos', userId);
      setProgress('Yapay zekâ temizliği doğruluyor…');
      const cleanup = await submitCleanup({ reportId, photoPath: afterPath, latitude: coords.latitude, longitude: coords.longitude });
      if (cleanup.status === 'approved') {
        setOutcome({ tone: 'success', reportId, text: `Katkın doğrulandı! +${cleanup.points ?? 0} EcoPuan kazandın.` });
      } else if (cleanup.status === 'manual_review' || cleanup.status === 'pending') {
        setOutcome({ tone: 'info', reportId, text: 'Katkın alındı. Onaylanınca EcoPuanın hemen bakiyene eklenecek.' });
      } else if (cleanup.status === 'rejected') {
        setOutcome({ tone: 'danger', reportId, text: 'Sonrası fotoğrafında alan temiz görünmüyor. Temiz halini tekrar çek.' });
      } else {
        setOutcome({ tone: 'danger', reportId, text: ecErrorText({ message: cleanup.status }) });
      }
      void reload();
    } catch (e) {
      setError(ecErrorText(e));
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  const done = outcome?.tone === 'success' || outcome?.tone === 'info';

  return (
    <View style={styles.flex}>
      <EcHeader variant="sub" title="Çevresel Katkı Bildir" showBell={false} />
      <EcScroll>
        <Steps count={4} current={step} labels={STEP_LABELS} />

        {step === 1 ? (
          <>
            <PhotoFrame
              photo={before}
              label="Kirli alanın fotoğrafını çek"
              hint="Yalnızca kamera kullanılır. Konum ve saat kendiliğinden eklenir."
              onPress={() => void pick('before')}
            />
            <View style={styles.aiChip}>
              <Ionicons name="sparkles" size={15} color={ds.gradTo} />
              <Text style={styles.aiChipText}>AI Analiz</Text>
            </View>
            <SoftCard style={styles.row}>
              <View style={styles.rowIcon}>
                <MaterialCommunityIcons name="robot-outline" size={22} color={ds.gradTo} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.rowTitle}>Yapay zekâ ile doğrulanır</Text>
                <Text style={styles.rowSub}>Gönderdiğinde yapay zekâ fotoğrafta kirlilik olup olmadığını ve türünü kontrol eder.</Text>
              </View>
            </SoftCard>
          </>
        ) : null}

        {step === 2 ? (
          <SoftCard style={{ gap: 12 }}>
            <View style={styles.rowInline}>
              <View style={styles.rowIcon}>
                <Ionicons name="location" size={22} color={ds.gradTo} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.rowTitle}>{coords ? 'Konum alındı' : 'Konum'}</Text>
                <Text style={styles.rowSub} numberOfLines={3}>
                  {locating
                    ? 'Konumun alınıyor…'
                    : coords
                      ? (place?.address ?? `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`)
                      : 'Konumun otomatik kaydedilecek.'}
                </Text>
              </View>
              {locating ? <ActivityIndicator color={ds.gradTo} /> : coords ? <Ionicons name="checkmark-circle" size={24} color={ds.gradFrom} /> : null}
            </View>
            <PrimaryButton label="Konumu yenile" icon="refresh" tone="outline" onPress={() => void locate()} />
          </SoftCard>
        ) : null}

        {step === 3 ? (
          <>
            <Text style={styles.section}>Kategori Seç</Text>
            <View style={styles.cats}>
              {CATEGORIES.map((c) => {
                const on = c.key === category;
                return (
                  <Pressable
                    key={c.key}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    onPress={() => setCategory(c.key)}
                    style={[styles.cat, on && styles.catOn]}>
                    <MaterialCommunityIcons name={c.icon} size={26} color={on ? ds.gradTo : '#6B7F77'} />
                    <Text style={[styles.catText, on && styles.catTextOn]} numberOfLines={2}>
                      {c.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.section}>Temizledikten sonra</Text>
            <PhotoFrame
              photo={after}
              label="Temiz alanın fotoğrafını çek"
              hint="Aynı yeri temizledikten sonra çek; yapay zekâ temizliği doğrular."
              onPress={() => void pick('after')}
              small
            />
          </>
        ) : null}

        {step === 4 ? (
          <>
            <SoftCard style={{ gap: 12 }}>
              <View style={styles.thumbs}>
                {before ? <Image source={{ uri: before.uri }} style={styles.thumb} contentFit="cover" /> : null}
                <Ionicons name="arrow-forward" size={22} color={ds.gradTo} />
                {after ? <Image source={{ uri: after.uri }} style={styles.thumb} contentFit="cover" /> : null}
              </View>
              <Summary icon="location-outline" text={place?.address ?? (coords ? `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}` : '—')} />
              <Summary icon="pricetag-outline" text={CATEGORIES.find((c) => c.key === category)?.label ?? ''} />
            </SoftCard>

            {busy || detected ? (
              <SoftCard style={styles.row}>
                {busy ? (
                  <ActivityIndicator color={ds.gradTo} />
                ) : (
                  <Ionicons name={detected?.category ? 'checkmark-circle' : 'alert-circle'} size={30} color={detected?.category ? ds.gradFrom : ec.warning} />
                )}
                <View style={styles.flex}>
                  <Text style={styles.rowTitle}>{busy ? 'Yapay zekâ çalışıyor' : detected?.category ? 'Kirlilik tespit edildi' : 'Yapay zekâ sonucu'}</Text>
                  <Text style={styles.rowSub}>
                    {busy
                      ? progress
                      : detected?.category
                        ? `${t(`category.${detected.category}` as never)}${detected.severity ? ` · ${t(`severity.${detected.severity}` as never)}` : ''}${detected.hazardous ? ' · Dikkat: tehlikeli olabilir' : ''}`
                        : 'Sonuç bekleniyor'}
                  </Text>
                </View>
              </SoftCard>
            ) : null}
          </>
        ) : null}

        {error ? <EcNotice tone="danger" text={error} /> : null}
        {outcome ? <EcNotice tone={outcome.tone} text={outcome.text} /> : null}
        {outcome?.reportId ? (
          <PrimaryButton
            label="Bildirimi Görüntüle"
            icon="document-text-outline"
            tone="outline"
            onPress={() => router.push({ pathname: '/report/[id]', params: { id: outcome.reportId as string } })}
          />
        ) : null}

        <View style={styles.actions}>
          {step > 1 && !busy && !done ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Önceki adım" onPress={() => setStep((s) => s - 1)} style={styles.backBtn}>
              <Ionicons name="chevron-back" size={22} color={ds.ink} />
            </Pressable>
          ) : null}
          {step < 4 ? (
            <GradientButton label="Devam Et" onPress={next} style={styles.flex} />
          ) : done ? (
            <GradientButton label="Yeni katkı bildir" icon="add" onPress={reset} style={styles.flex} />
          ) : (
            <GradientButton label="Gönder" icon="paper-plane-outline" onPress={() => void send()} loading={busy} style={styles.flex} />
          )}
        </View>
      </EcScroll>
    </View>
  );
}

function PhotoFrame({ photo, label, hint, onPress, small = false }: { photo: PickedPhoto | null; label: string; hint: string; onPress: () => void; small?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.frame, small && { aspectRatio: 1.9 }]}>
      {photo ? (
        <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <View style={styles.framePlaceholder}>
          <View style={styles.cameraCircle}>
            <Ionicons name="camera" size={30} color="#fff" />
          </View>
          <Text style={styles.frameLabel}>{label}</Text>
          <Text style={styles.frameHint}>{hint}</Text>
        </View>
      )}
      {/* viewfinder corners */}
      <View style={[styles.corner, styles.cTL]} />
      <View style={[styles.corner, styles.cTR]} />
      <View style={[styles.corner, styles.cBL]} />
      <View style={[styles.corner, styles.cBR]} />
      {photo ? (
        <View style={styles.retake}>
          <Ionicons name="camera-reverse-outline" size={16} color={ds.ink} />
          <Text style={styles.retakeText}>Yeniden çek</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

function Summary({ icon, text }: { icon: ComponentProps<typeof Ionicons>['name']; text: string }) {
  return (
    <View style={styles.summary}>
      <Ionicons name={icon} size={18} color={ds.gradTo} />
      <Text style={styles.summaryText} numberOfLines={2}>
        {text}
      </Text>
    </View>
  );
}

const C = 26;
const styles = StyleSheet.create({
  flex: { flex: 1 },
  frame: { width: '100%', aspectRatio: 1.25, borderRadius: 24, overflow: 'hidden', backgroundColor: '#DDEFE8', ...softShadow },
  framePlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8 },
  cameraCircle: { width: 64, height: 64, borderRadius: 32, backgroundColor: ds.gradTo, alignItems: 'center', justifyContent: 'center' },
  frameLabel: { fontSize: 16.5, fontWeight: '800', color: ds.ink, textAlign: 'center' },
  frameHint: { fontSize: 13, color: ds.sub, textAlign: 'center', lineHeight: 18 },
  corner: { position: 'absolute', width: C, height: C, borderColor: '#fff' },
  cTL: { top: 16, left: 16, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 10 },
  cTR: { top: 16, right: 16, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 10 },
  cBL: { bottom: 16, left: 16, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 10 },
  cBR: { bottom: 16, right: 16, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 10 },
  retake: { position: 'absolute', right: 14, top: 14, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  retakeText: { fontSize: 12, fontWeight: '700', color: ds.ink },
  aiChip: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7, marginTop: -30, borderWidth: 1, borderColor: ds.cardBorder, ...softShadow },
  aiChipText: { fontWeight: '800', color: ds.gradTo, fontSize: 13.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowInline: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#E3F7E9', alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontWeight: '800', color: ds.ink, fontSize: 15.5 },
  rowSub: { color: ds.sub, fontSize: 13, lineHeight: 18, marginTop: 2 },
  section: { fontSize: 17, fontWeight: '800', color: ds.ink },
  cats: { flexDirection: 'row', gap: 10 },
  cat: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 12, paddingHorizontal: 4, borderRadius: 18, backgroundColor: '#fff', borderWidth: 1.5, borderColor: ds.cardBorder },
  catOn: { borderColor: ds.gradFrom, backgroundColor: '#ECFBF1' },
  catText: { fontSize: 12, fontWeight: '700', color: '#6B7F77', textAlign: 'center' },
  catTextOn: { color: ds.gradTo },
  thumbs: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  thumb: { flex: 1, aspectRatio: 1.3, borderRadius: 16 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  summaryText: { flex: 1, color: ds.ink, fontSize: 14, fontWeight: '600' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  backBtn: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: ds.cardBorder, ...softShadow },
});
