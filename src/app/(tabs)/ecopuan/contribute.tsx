// EARTHCARE · Çevresel Katkı Bildir: the ONE way to report (the old single-page form redirects here).
// Four steps: 1 Fotoğraf · 2 Konum · 3 Detay (sorun türü + ayrıntı, optional note, optional "after" photo) · 4 Gönder.
// Pollution (Çevre) goes through the AI photo check; park, infrastructure and disaster reports are
// recorded directly. An "after" photo, if given, is sent as a cleanup on the new report.
// Points are paid by the existing server flow (at report time, and again when a cleanup is verified).
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { NavigationBar } from 'expo-navigation-bar';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type ComponentProps, useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { ds, GradientButton, softShadow, SoftCard, Steps } from '@/earthcare/components/design';
import { EcHeader, EcNotice, EcScroll, PrimaryButton } from '@/earthcare/components/ui';
import { useEcPoints } from '@/earthcare/points-context';
import { ecErrorText } from '@/earthcare/strings';
import { ec } from '@/earthcare/theme';
import { type StringKey, useI18n } from '@/i18n';
import { addReportPhotos, setReportCategory, submitCleanup, submitIssue, submitReport } from '@/lib/api';
import { ISSUE_GROUPS, type IssueGroup } from '@/lib/categories';
import { errorKey } from '@/lib/errors';
import { type Coords, describePlace, getCurrentCoords, type Place } from '@/lib/geo';
import { createReportFlow } from '@/lib/report-flow';
import { type PickedPhoto, pickPhoto, uploadPhoto } from '@/lib/photo';
import { type CheckState, usePhotoChecks } from '@/lib/use-photo-checks';
import type { Severity } from '@/lib/types';
import { useAuth } from '@/providers/auth';
import { Chip, Field } from '@/ui/components';
import { glassBg, paper } from '@/ui/mode';

type Mci = ComponentProps<typeof MaterialCommunityIcons>['name'];

interface Outcome {
  tone: 'success' | 'info' | 'danger';
  text: string;
  reportId?: string | null;
  /** the photo was not accepted: offer to take a new one */
  retake?: boolean;
  /** an open report is already at this spot: offer "report anyway" */
  canForce?: boolean;
}

interface Detected {
  category: string | null;
  severity: Severity | null;
  hazardous: boolean;
}

const GROUP_ICONS: Record<IssueGroup, Mci> = {
  environment: 'leaf',
  park_nature: 'flower-outline',
  infrastructure: 'wrench-outline',
  disaster: 'weather-lightning-rainy',
};

const SEVERITIES: Severity[] = ['low', 'medium', 'high'];

export default function ContributeScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const stepLabels = [t('c.step1'), t('c.step2'), t('c.step3'), t('c.step4')];
  const { userId, refresh } = useAuth();
  const { reload } = useEcPoints();
  const [step, setStep] = useState(1);
  const [before, setBefore] = useState<PickedPhoto | null>(null);
  const [extraPhotos, setExtraPhotos] = useState<PickedPhoto[]>([]);
  const [after, setAfter] = useState<PickedPhoto | null>(null);
  // uploads and AI-checks each photo as soon as it is taken; "send" reuses the same files
  const { check, stateOf, upload, forget, forgetUpload, reset: resetChecks } = usePhotoChecks(userId ?? null);
  const [group, setGroup] = useState<IssueGroup>('environment');
  const [issueType, setIssueType] = useState<string | null>(null);
  const [note, setNote] = useState('');
  // where the screen is now (fallback), and a position the person asked for with "Konumu yenile"
  const [screenCoords, setScreenCoords] = useState<Coords | null>(null);
  const [refreshed, setRefreshed] = useState<Coords | null>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const [locating, setLocating] = useState(!!userId);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [detected, setDetected] = useState<Detected | null>(null);
  /** chosen before sending, so a send never stops for a question (used when the AI cannot judge) */
  const [severity, setSeverity] = useState<Severity>('medium');
  /** "report anyway" consent and the double-tap guard, kept until the report is saved or given up */
  const [flow] = useState(createReportFlow);

  // The report's position is the one captured with its photo; it is sent exactly as it is.
  const shot = before?.capture;
  const latitude = refreshed?.latitude ?? shot?.latitude ?? screenCoords?.latitude ?? null;
  const longitude = refreshed?.longitude ?? shot?.longitude ?? screenCoords?.longitude ?? null;
  const coords = latitude !== null && longitude !== null ? { latitude, longitude } : null;

  useEffect(() => {
    if (latitude === null || longitude === null) return;
    let active = true;
    void describePlace({ latitude, longitude }).then((found) => {
      if (active) setPlace(found);
    });
    return () => {
      active = false;
    };
  }, [latitude, longitude]);

  const applyCoords = useCallback((found: Coords | null) => {
    setScreenCoords(found);
    setLocating(false);
  }, []);

  const locate = async () => {
    setLocating(true);
    setError(null);
    const found = await getCurrentCoords();
    setLocating(false);
    if (found) setRefreshed(found);
    else setError('Konumunu alamadık. Konum iznini açıp tekrar dene.');
  };

  // Location is read once when the screen opens (refresh with "Konumu yenile").
  useEffect(() => {
    if (!userId) return;
    let active = true;
    void getCurrentCoords().then((found) => {
      if (active) applyCoords(found);
    });
    return () => {
      active = false;
    };
  }, [userId, applyCoords]);

  // Live camera only: the gallery is never offered (prevents downloaded or AI-made photos).
  const pick = async (apply: (photo: PickedPhoto) => void) => {
    setError(null);
    try {
      const photo = await pickPhoto();
      if (photo) apply(photo);
    } catch (e) {
      setError(t(errorKey(e)));
    }
  };

  const pickBefore = () =>
    void pick((photo) => {
      forget(before);
      setRefreshed(null);
      setBefore(photo);
      setOutcome(null);
      void check(photo);
    });
  const pickExtra = (index: number) =>
    void pick((photo) => {
      forget(extraPhotos[index]);
      setExtraPhotos((prev) => {
        const next = [...prev];
        next[index] = photo;
        return next;
      });
      void check(photo);
    });
  const removeExtra = (index: number) => {
    forget(extraPhotos[index]);
    setExtraPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  // Road, park and disaster photos need not show pollution, so only pollution reports are held back.
  const beforeCheck = stateOf(before);
  const extraChecks = extraPhotos.map((p) => stateOf(p));
  const checking = [beforeCheck, ...extraChecks].some((c) => c.status === 'checking');
  const blocked =
    group !== 'environment'
      ? null
      : beforeCheck.status === 'flagged'
        ? t('check.blockedMain')
        : extraChecks.some((c) => c.status === 'flagged')
          ? t('check.blockedExtra')
          : null;

  const canContinue = step === 1 ? !!before : step === 2 ? !!coords : true;

  const next = () => {
    if (!userId) return router.push('/auth/sign-in');
    if (!canContinue) {
      setError(step === 1 ? t('c.needPhoto') : t('c.needLocation'));
      return;
    }
    setError(null);
    // a photo taken before signing in has not been checked yet
    for (const photo of [before, ...extraPhotos]) {
      if (photo && stateOf(photo).status === 'idle') void check(photo);
    }
    setStep((s) => Math.min(4, s + 1));
  };

  const reset = () => {
    flow.reset();
    resetChecks();
    setBefore(null);
    setRefreshed(null);
    setPlace(null);
    void getCurrentCoords().then(applyCoords);
    setExtraPhotos([]);
    setAfter(null);
    setNote('');
    setIssueType(null);
    setOutcome(null);
    setDetected(null);
    setSeverity('medium');
    setError(null);
    setStep(1);
  };

  const send = async () => {
    if (!userId) return router.push('/auth/sign-in');
    if (!before || !coords) return setError('Fotoğraf ve konum tamam olmalı.');
    if (checking) return setError(t('check.waiting'));
    if (blocked) return setError(blocked);
    if (!flow.begin()) return;
    setBusy(true);
    setError(null);
    setOutcome(null);
    setDetected(null);
    try {
      setProgress(t('new.uploading'));
      // usually done already (the check uploaded them); a failed one is tried again here
      const [path, extras] = await Promise.all([upload(before), Promise.all(extraPhotos.filter(Boolean).map(upload))]);

      setProgress(group === 'environment' ? 'Yapay zekâ kirliliği analiz ediyor…' : t('new.analyzing'));
      const base = {
        photoPath: path,
        latitude: coords.latitude,
        longitude: coords.longitude,
        address: place?.address ?? null,
        city: place?.city ?? null,
        country: place?.country ?? null,
        description: note.trim() || null,
        userSeverity: severity,
        force: flow.allowDuplicateLocation,
      };
      const result = group === 'environment' ? await submitReport(base) : await submitIssue({ ...base, issueGroup: group, issueType });
      setDetected({ category: result.category ?? null, severity: result.severity ?? null, hazardous: !!result.hazardous });
      const reportId = result.report_id ?? null;

      switch (result.status) {
        case 'not_pollution':
        case 'unclear':
          forgetUpload(before);
          setOutcome({
            tone: 'danger',
            retake: true,
            text: t(result.status === 'unclear' ? 'new.unclearBody' : 'new.notPollutionBody'),
          });
          return;
        case 'duplicate':
          // the server keeps the photo, so "report anyway" sends the same one
          setOutcome({ tone: 'info', reportId, canForce: true, text: t('new.duplicateBody') });
          return;
        case 'pending_review':
        case 'created':
          break;
        default:
          // the server removed the uploaded file, so the next try uploads again
          forgetUpload(before);
          setError(t(errorKey(result.status)));
          return;
      }

      flow.reset(); // saved: the next report is warned again
      // the chosen type helps route the report; a failure here never blocks the report
      if (reportId && group === 'environment' && issueType) void setReportCategory(reportId, group, issueType).catch(() => {});

      // extra photos go onto the saved report; a failure here never blocks the report
      let extrasFailed = '';
      if (reportId && extras.length > 0) {
        try {
          await addReportPhotos(reportId, extras);
        } catch {
          extrasFailed = 'Ek fotoğraflar kaydedilemedi.';
        }
      }

      if (result.status === 'pending_review') {
        setOutcome({ tone: 'info', reportId, text: [t('new.reviewBody'), extrasFailed].filter(Boolean).join(' ') });
        return;
      }

      const parts: string[] = [result.points ? t('new.createdBody', { n: result.points }) : t('new.createdNoPoints')];
      if (result.ai_available === false) parts.push(t('new.createdNoAi'));
      if (result.hazardous) parts.push(t('new.hazard'));
      if (extrasFailed) parts.push(extrasFailed);

      // optional "after" photo = a cleanup on this report (pollution reports only)
      if (after && reportId && group === 'environment') {
        setProgress('Sonrası fotoğrafı yükleniyor…');
        try {
          const afterPath = await uploadPhoto(after, 'cleanup-photos', userId);
          setProgress('Yapay zekâ temizliği doğruluyor…');
          const cleanup = await submitCleanup({ reportId, photoPath: afterPath, latitude: coords.latitude, longitude: coords.longitude });
          if (cleanup.status === 'approved') parts.push(`Temizliğin doğrulandı: +${cleanup.points ?? 0} EC.`);
          else if (cleanup.status === 'manual_review' || cleanup.status === 'pending') parts.push('Temizlik fotoğrafın incelemede. Onaylanınca EC bakiyene eklenecek.');
          else if (cleanup.status === 'rejected') parts.push('Sonrası fotoğrafında alan temiz görünmüyor. Bildirimi açıp temiz halini tekrar ekleyebilirsin.');
          else parts.push(ecErrorText({ message: cleanup.status }));
        } catch (e) {
          parts.push(`Temizlik fotoğrafı gönderilemedi: ${ecErrorText(e)}`);
        }
      }
      setOutcome({ tone: 'success', reportId, text: parts.join(' ') });
      void reload();
      void refresh();
    } catch (e) {
      setError(t(errorKey(e)));
    } finally {
      flow.end();
      setBusy(false);
      setProgress('');
    }
  };

  const done = outcome?.tone === 'success' || (outcome?.tone === 'info' && !outcome.canForce);
  const groupDef = ISSUE_GROUPS.find((g) => g.group === group) ?? ISSUE_GROUPS[0];

  // Android: the system buttons stay out of the way of "Gönder" while a report is being made (a swipe
  // from the bottom edge shows them for a moment). They come back on leaving or once it is sent.
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android' || done) return;
      NavigationBar.setHidden(true);
      return () => NavigationBar.setHidden(false);
    }, [done]),
  );

  return (
    <View style={styles.flex}>
      <EcHeader variant="sub" title={t('menu.contribute')} titleIcon="camera-outline" showBell={false} />
      <EcScroll>
        <Steps count={4} current={step} labels={stepLabels} />

        {!userId ? <EcNotice tone="info" text={t('c.signInToSend')} /> : null}

        {step === 1 ? (
          <>
            <PhotoFrame
              photo={before}
              label={t('c.takePhoto')}
              hint={t('c.takePhotoHint')}
              onPress={pickBefore}
            />
            <CheckLine state={beforeCheck} onRetry={() => before && void check(before)} />
            {beforeCheck.status === 'flagged' ? <Text style={styles.note}>{t('check.otherGroup')}</Text> : null}
            {before ? (
              <>
                <Text style={styles.note}>{t('c.extraNote')}</Text>
                <View style={styles.extras}>
                  {[0, 1].map((index) => {
                    const extra = extraPhotos[index];
                    return extra ? (
                      <View key={index} style={styles.extraSlot}>
                        <Pressable accessibilityRole="button" accessibilityLabel={t('new.retake')} onPress={() => pickExtra(index)}>
                          <Image source={{ uri: extra.uri }} style={styles.extraImg} contentFit="cover" />
                        </Pressable>
                        <CheckBadge state={stateOf(extra)} onRetry={() => void check(extra)} />
                        <Pressable accessibilityRole="button" accessibilityLabel={t('c.removeExtra')} style={styles.removeBtn} onPress={() => removeExtra(index)}>
                          <Ionicons name="close-circle" size={24} color={ec.danger} />
                        </Pressable>
                      </View>
                    ) : (
                      <Pressable key={index} accessibilityRole="button" accessibilityLabel={t('new.addPhoto')} style={[styles.extraSlot, styles.extraAdd]} onPress={() => pickExtra(index)}>
                        <Ionicons name="camera-outline" size={24} color={ds.sub} />
                        <Text style={styles.extraAddText}>{t('new.addPhoto')}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            ) : null}
            <View style={styles.aiChip}>
              <MaterialCommunityIcons name="robot-outline" size={18} color="#fff" />
              <Text style={styles.aiChipTitle}>{t('c.aiTitle')}</Text>
              <Text style={styles.aiChipText} numberOfLines={2}>
                {t('c.aiText')}
              </Text>
            </View>
          </>
        ) : null}

        {step === 2 ? (
          <SoftCard style={{ gap: 12 }}>
            <View style={styles.rowInline}>
              <View style={styles.rowIcon}>
                <Ionicons name="location" size={22} color={ds.gradTo} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.rowTitle}>{coords ? t('new.locationReady') : t('c.location')}</Text>
                <Text style={styles.rowSub} numberOfLines={3}>
                  {locating
                    ? t('new.locating')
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
            <Text style={styles.section}>{t('c.issueType')}</Text>
            <View style={styles.cats}>
              {ISSUE_GROUPS.map((g) => {
                const on = g.group === group;
                return (
                  <Pressable
                    key={g.group}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    onPress={() => {
                      setGroup(g.group);
                      setIssueType(null);
                    }}
                    style={[styles.cat, on && styles.catOn]}>
                    <MaterialCommunityIcons name={GROUP_ICONS[g.group]} size={26} color={on ? ds.gradTo : '#6B7F77'} />
                    <Text style={[styles.catText, on && styles.catTextOn]} numberOfLines={2}>
                      {t(`group.${g.group}`)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.section}>{t('c.detail')}</Text>
            <View style={styles.chips}>
              {groupDef.types.map((type) => (
                <Chip key={type} label={t(`issue.${type}` as StringKey)} selected={issueType === type} onPress={() => setIssueType(issueType === type ? null : type)} />
              ))}
            </View>
            {group === 'disaster' || issueType === 'hazardous_waste' ? <EcNotice tone="danger" text={t('new.emergency')} /> : null}

            <Text style={styles.section}>Ne kadar ciddi?</Text>
            <View style={styles.chips}>
              {SEVERITIES.map((value) => (
                <Chip key={value} label={t(`severity.${value}`)} selected={severity === value} onPress={() => setSeverity(value)} />
              ))}
            </View>

            <Field label={t('new.note')} value={note} onChangeText={setNote} maxLength={500} multiline style={styles.noteInput} />

            {group === 'environment' ? (
              <>
                <Text style={styles.section}>{t('c.cleanedTitle')}</Text>
                <PhotoFrame
                  photo={after}
                  label={t('c.afterPhoto')}
                  hint={t('c.afterHint')}
                  onPress={() => void pick(setAfter)}
                  small
                />
                {after ? (
                  <Pressable accessibilityRole="button" onPress={() => setAfter(null)} style={styles.clearAfter}>
                    <Text style={styles.clearAfterText}>{t('c.removeAfter')}</Text>
                  </Pressable>
                ) : null}
              </>
            ) : null}
          </>
        ) : null}

        {step === 4 ? (
          <>
            <SoftCard style={{ gap: 12 }}>
              <View style={styles.thumbs}>
                {before ? <Image source={{ uri: before.uri }} style={styles.thumb} contentFit="cover" /> : null}
                {after && group === 'environment' ? (
                  <>
                    <Ionicons name="arrow-forward" size={22} color={ds.gradTo} />
                    <Image source={{ uri: after.uri }} style={styles.thumb} contentFit="cover" />
                  </>
                ) : null}
              </View>
              <Summary icon="location-outline" text={place?.address ?? (coords ? `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}` : '—')} />
              <Summary icon="pricetag-outline" text={[t(`group.${group}`), issueType ? t(`issue.${issueType}` as StringKey) : null].filter(Boolean).join(' · ')} />
              {note.trim() ? <Summary icon="document-text-outline" text={note.trim()} /> : null}
            </SoftCard>

            {busy || detected?.category ? (
              <SoftCard style={styles.row}>
                {busy ? (
                  <ActivityIndicator color={ds.gradTo} />
                ) : (
                  <Ionicons name="checkmark-circle" size={30} color={ds.gradFrom} />
                )}
                <View style={styles.flex}>
                  <Text style={styles.rowTitle}>{busy ? t('c.sending') : t('c.detected')}</Text>
                  <Text style={styles.rowSub}>
                    {busy
                      ? progress
                      : detected?.category
                        ? `${t(`category.${detected.category}` as StringKey)}${detected.severity ? ` · ${t(`severity.${detected.severity}` as StringKey)}` : ''}${detected.hazardous ? ` · ${t('c.hazardNote')}` : ''}`
                        : t('c.awaiting')}
                  </Text>
                </View>
              </SoftCard>
            ) : null}

          </>
        ) : null}

        {step > 1 && !done && checking ? <EcNotice tone="info" text={t('check.waiting')} /> : null}
        {step > 2 && !done && !checking && blocked ? <EcNotice tone="danger" text={blocked} /> : null}
        {error ? <EcNotice tone="danger" text={error} /> : null}
        {outcome ? <EcNotice tone={outcome.tone} text={outcome.text} /> : null}
        {outcome?.reportId ? (
          <PrimaryButton
            label={outcome.canForce ? t('new.openExisting') : t('new.viewReport')}
            icon="document-text-outline"
            tone="outline"
            onPress={() => router.push({ pathname: '/report/[id]', params: { id: outcome.reportId as string } })}
          />
        ) : null}
        {outcome?.canForce ? (
          <>
            {/* sends what is already here: same photo, type and location */}
            <PrimaryButton
              label={t('new.reportAnyway')}
              icon="paper-plane-outline"
              onPress={() => {
                flow.allowDuplicate();
                void send();
              }}
            />
            <PrimaryButton label={t('common.cancel')} tone="outline" onPress={reset} />
          </>
        ) : null}
        {outcome?.retake ? (
          <PrimaryButton
            label={t('new.retake')}
            icon="camera"
            onPress={() => {
              forget(before);
              setBefore(null);
              setOutcome(null);
              setStep(1);
            }}
          />
        ) : null}

        <View style={[styles.actions, { paddingBottom: insets.bottom + 20 }]}>
          {step > 1 && !busy && !done ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t('c.back')} onPress={() => setStep((s) => s - 1)} style={styles.backBtn}>
              <Ionicons name="chevron-back" size={22} color={ds.ink} />
            </Pressable>
          ) : null}
          {step < 4 ? (
            <GradientButton label={t('c.next')} onPress={next} style={styles.flex} />
          ) : done ? (
            <GradientButton label={t('c.another')} icon="add" onPress={reset} style={styles.flex} />
          ) : !outcome?.retake && !outcome?.canForce ? (
            <GradientButton label={t('c.send')} icon="paper-plane-outline" onPress={() => void send()} loading={busy} disabled={checking || !!blocked} style={styles.flex} />
          ) : null}
        </View>
      </EcScroll>
    </View>
  );
}

function PhotoFrame({ photo, label, hint, onPress, small = false }: { photo: PickedPhoto | null; label: string; hint: string; onPress: () => void; small?: boolean }) {
  const { t } = useI18n();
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
          <Text style={styles.retakeText}>{t('c.retake')}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const CHECK_LOOK = {
  checking: { icon: 'hourglass-outline', color: ds.sub, short: 'check.shortChecking' },
  approved: { icon: 'checkmark-circle', color: ds.gradTo, short: 'check.shortApproved' },
  flagged: { icon: 'alert-circle', color: ec.danger, short: 'check.shortFlagged' },
  error: { icon: 'refresh', color: ds.ink, short: 'check.shortError' },
} as const;

/** Result of the main photo's check, with "try again" when it could not be checked. */
function CheckLine({ state, onRetry }: { state: CheckState; onRetry: () => void }) {
  const { t } = useI18n();
  if (state.status === 'idle') return null;
  const look = CHECK_LOOK[state.status];
  const text =
    state.status === 'checking'
      ? t('check.checking')
      : state.status === 'approved'
        ? t(state.review ? 'check.review' : 'check.approved')
        : state.status === 'flagged'
          ? t(state.reason === 'unclear' ? 'check.unclear' : 'check.notPollution')
          : t(state.reason === 'rate_limited' ? 'check.rateLimited' : 'check.error');
  return (
    <View style={styles.checkLine} accessibilityLiveRegion="polite">
      {state.status === 'checking' ? <ActivityIndicator color={ds.gradTo} /> : <Ionicons name={look.icon} size={22} color={look.color} />}
      <Text style={styles.summaryText}>{text}</Text>
      {state.status === 'error' && state.reason === 'failed' ? (
        <Pressable accessibilityRole="button" onPress={onRetry} hitSlop={8}>
          <Text style={styles.retryText}>{t('check.retry')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** The same on an extra photo's thumbnail; tapping a failed one tries again. */
function CheckBadge({ state, onRetry }: { state: CheckState; onRetry: () => void }) {
  const { t } = useI18n();
  if (state.status === 'idle') return null;
  const look = CHECK_LOOK[state.status];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={state.status === 'error' ? t('check.retry') : t(look.short)}
      disabled={state.status !== 'error'}
      onPress={onRetry}
      style={styles.badge}>
      {state.status === 'checking' ? <ActivityIndicator size="small" color={ds.gradTo} /> : <Ionicons name={look.icon} size={14} color={look.color} />}
      <Text style={styles.badgeText} numberOfLines={1}>
        {t(look.short)}
      </Text>
    </Pressable>
  );
}

function Summary({ icon, text }: { icon: ComponentProps<typeof Ionicons>['name']; text: string }) {
  return (
    <View style={styles.summary}>
      <Ionicons name={icon} size={18} color={ds.gradTo} />
      <Text style={styles.summaryText} numberOfLines={3}>
        {text}
      </Text>
    </View>
  );
}

const C = 26;
const styles = StyleSheet.create({
  flex: { flex: 1 },
  frame: { width: '100%', aspectRatio: 1.25, borderRadius: 0, overflow: 'hidden', backgroundColor: '#DDEFE8', ...softShadow },
  framePlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8 },
  cameraCircle: { width: 64, height: 64, borderRadius: 32, backgroundColor: ds.gradTo, alignItems: 'center', justifyContent: 'center' },
  frameLabel: { fontSize: 16.5, fontWeight: '800', color: ds.ink, textAlign: 'center' },
  frameHint: { fontSize: 13, color: ds.sub, textAlign: 'center', lineHeight: 18 },
  corner: { position: 'absolute', width: C, height: C, borderColor: ds.cardBorder },
  cTL: { top: 16, left: 16, borderTopWidth: 4, borderLeftWidth: 4 },
  cTR: { top: 16, right: 16, borderTopWidth: 4, borderRightWidth: 4 },
  cBL: { bottom: 16, left: 16, borderBottomWidth: 4, borderLeftWidth: 4 },
  cBR: { bottom: 16, right: 16, borderBottomWidth: 4, borderRightWidth: 4 },
  retake: { position: 'absolute', right: 14, top: 14, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: glassBg(0.92), paddingHorizontal: 10, paddingVertical: 5 },
  retakeText: { fontSize: 12, fontWeight: '700', color: ds.ink },
  note: { color: ds.sub, fontSize: 13, textAlign: 'center' },
  checkLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  retryText: { color: ds.gradTo, fontWeight: '800', fontSize: 14 },
  badge: { position: 'absolute', left: 6, bottom: 6, right: 6, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: glassBg(0.92), paddingHorizontal: 8, paddingVertical: 4 },
  badgeText: { flexShrink: 1, fontSize: 11.5, fontWeight: '700', color: ds.ink },
  extras: { flexDirection: 'row', gap: 10 },
  extraSlot: { flex: 1, aspectRatio: 1.6, position: 'relative' },
  extraImg: { width: '100%', height: '100%' },
  extraAdd: { alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 1.5, borderStyle: 'dashed', borderColor: ds.cardBorder, backgroundColor: paper },
  extraAddText: { fontSize: 12, color: ds.sub },
  removeBtn: { position: 'absolute', top: -8, right: -8, backgroundColor: paper, borderRadius: 12 },
  aiChip: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'center', maxWidth: '100%', backgroundColor: '#0E4F38', paddingVertical: 8, paddingHorizontal: 14 },
  aiChipTitle: { color: '#fff', fontWeight: '800', fontSize: 13.5 },
  aiChipText: { flexShrink: 1, color: 'rgba(255,255,255,0.82)', fontSize: 12.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowInline: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowIcon: { width: 44, height: 44, backgroundColor: '#E3F7E9', alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontWeight: '800', color: ds.ink, fontSize: 15.5 },
  rowSub: { color: ds.sub, fontSize: 13, lineHeight: 18, marginTop: 2 },
  section: { fontSize: 17, fontWeight: '800', color: ds.ink },
  cats: { flexDirection: 'row', gap: 8 },
  cat: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 12, paddingHorizontal: 4, backgroundColor: paper, borderWidth: 1.5, borderColor: ds.cardBorder },
  catOn: { borderColor: ds.gradFrom, backgroundColor: '#ECFBF1' },
  catText: { fontSize: 11.5, fontWeight: '700', color: '#6B7F77', textAlign: 'center' },
  catTextOn: { color: ds.gradTo },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  noteInput: { minHeight: 80, textAlignVertical: 'top' },
  clearAfter: { alignItems: 'center', paddingVertical: 4 },
  clearAfterText: { fontSize: 13.5, fontWeight: '700', color: ds.sub },
  thumbs: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  thumb: { flex: 1, aspectRatio: 1.3 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  summaryText: { flex: 1, color: ds.ink, fontSize: 14, fontWeight: '600' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  backBtn: { width: 58, height: 58, borderRadius: 29, backgroundColor: paper, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: ds.cardBorder, ...softShadow },
});
