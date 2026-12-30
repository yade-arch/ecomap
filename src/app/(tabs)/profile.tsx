// Profile tab: name, city, roles, language, leaderboard visibility, notifications,
// links to the staff panels and account deletion. Guests only see the language picker.

import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { type ComponentRef, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { Avatar, ds, softShadow, SoftBackground } from '@/earthcare/components/design';
import { LevelLadder } from '@/earthcare/components/levels';
import { EcHeader } from '@/earthcare/components/ui';
import { levelFor } from '@/earthcare/levels';
import { useEcPoints } from '@/earthcare/points-context';
import { formatKg, formatPoints } from '@/earthcare/theme';

import { LANGUAGE_NAMES, useI18n } from '@/i18n';
import { type BlockedUser, countUnread, deleteMyAccount, fetchBio, fetchBlocked, saveBio, setMyRoles, unblockUser, updateProfile } from '@/lib/api';
import { LANGUAGES, type Language, TR_CITIES } from '@/lib/config';
import { SelectField } from '@/ui/select';
import { errorKey } from '@/lib/errors';
import { maskEmail } from '@/lib/mask-email';
import { pickAvatar, uploadAvatar } from '@/lib/photo';
import type { AppRole } from '@/lib/types';
import { useAuth } from '@/providers/auth';
import { Button, EmptyView, Field, Notice, SectionTitle, confirm } from '@/ui/components';
import { colors, font, spacing } from '@/ui/theme';
import { glassBg, paper, setAppearanceMode, themed, useAppearance } from '@/ui/mode';

const CITY_OPTIONS = TR_CITIES.map((c) => ({ value: c as string, label: c }));

// An appearance change draws this screen again; it then continues at the same scroll position.
let keepScrollY = 0;

export default function ProfileScreen() {
  const appearanceMode = useAppearance();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [startY] = useState(() => keepScrollY);
  const scrollY = useRef(startY);
  useLayoutEffect(() => {
    if (startY > 0) scroll.current?.scrollTo({ y: startY, animated: false });
    keepScrollY = 0;
  }, [startY]);
  const { t, language, setLanguage } = useI18n();
  const { userId, profile, access, session, signOut, refresh } = useAuth();
  const router = useRouter();
  const { summary, earned } = useEcPoints();

  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger' | 'warning'; text: string } | null>(null);
  const [unread, setUnread] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (userId) void countUnread().then(setUnread).catch(() => {});
    }, [userId]),
  );

  // Refill the form when the saved profile changes (done while rendering, so no extra effect pass).
  const profileKey = `${profile?.display_name ?? ''}\u0000${profile?.city ?? ''}`;
  const [formFor, setFormFor] = useState<string | null>(null);
  if (formFor !== profileKey) {
    setFormFor(profileKey);
    setName(profile?.display_name ?? '');
    setCity(profile?.city ?? '');
  }

  // Language changes instantly and is also saved to the profile for next time.
  const [bio, setBio] = useState('');
  const [avatarBusy, setAvatarBusy] = useState(false);
  useEffect(() => {
    if (!userId) return;
    void fetchBio(userId).then((b) => setBio(b ?? ''));
  }, [userId]);

  // Profile photo: choose from the gallery or take one; uploaded and saved right away.
  const changeAvatar = async () => {
    if (!userId) return;
    const fromCamera = Platform.OS !== 'web' && !(await confirm(t('profile.photoSource'), t('profile.gallery'), t('profile.camera')));
    try {
      const photo = await pickAvatar(fromCamera);
      if (!photo) return;
      setAvatarBusy(true);
      const url = await uploadAvatar(photo, userId);
      await run(() => updateProfile(userId, { avatar_url: url }));
    } catch (error) {
      setNotice({ tone: 'danger', text: t(errorKey(error)) });
    } finally {
      setAvatarBusy(false);
    }
  };
  const chooseLanguage = (next: Language) => {
    setLanguage(next);
    if (userId) void updateProfile(userId, { preferred_language: next }).catch(() => {});
  };

  // light / dark
  const appearancePicker = (
    <View style={styles.modeRow}>
      {(
        [
          ['light', 'menu.appearanceLight', 'sunny-outline'],
          ['dark', 'menu.appearanceDark', 'moon-outline'],
        ] as const
      ).map(([mode, label, icon]) => (
        <Pressable
          key={mode}
          accessibilityRole="button"
          accessibilityState={{ selected: appearanceMode === mode }}
          onPress={() => {
            if (mode === appearanceMode) return;
            keepScrollY = scrollY.current;
            setAppearanceMode(mode);
          }}
          style={[styles.modeBtn, appearanceMode === mode && styles.modeBtnOn]}>
          <Ionicons name={icon} size={16} color={appearanceMode === mode ? '#fff' : ds.ink} />
          <Text style={[styles.modeText, appearanceMode === mode && { color: '#fff' }]}>{t(label)}</Text>
        </Pressable>
      ))}
    </View>
  );

  const languagePicker = (
    <SelectField
      title={t('profile.language')}
      icon="language"
      value={language}
      options={LANGUAGES.map((code) => ({ value: code, label: LANGUAGE_NAMES[code] }))}
      onChange={chooseLanguage}
    />
  );

  if (!userId || !profile) {
    return (
      <View style={styles.screen}>
      <SoftBackground />
      <EcHeader variant="home" title={t('tabs.profile')} titleIcon="person-circle-outline" />
      <ScrollView ref={scroll} contentOffset={{ x: 0, y: startY }} onScroll={(e) => (scrollY.current = e.nativeEvent.contentOffset.y)} scrollEventThrottle={32} style={styles.transparent} contentContainerStyle={styles.content}>
        <EmptyView
          icon="person-circle-outline"
          text={`${t('profile.guestTitle')}\n${t('profile.guestBody')}`}
          action={
            <View style={styles.guestActions}>
              <Button label={t('common.signUp')} onPress={() => router.push('/auth/sign-up')} />
              <Button label={t('common.signIn')} variant="secondary" onPress={() => router.push('/auth/sign-in')} />
            </View>
          }
        />
        <SectionTitle>{t('profile.language')}</SectionTitle>
        {languagePicker}
        {appearancePicker}
      </ScrollView>
      </View>
    );
  }

  // badge level: the same ladder as Başarılarım and the EcoPuan home (levels.ts), from the EcoPuan earned
  const contributions = profile.reports_count + profile.cleans_count;
  const level = levelFor(earned ?? profile.total_points);

  // Shared wrapper for every save: busy state, reload the profile, show success or error.
  const run = async (work: () => Promise<void>) => {
    setSaving(true);
    setNotice(null);
    try {
      await work();
      await refresh();
      setNotice({ tone: 'success', text: t('profile.saved') });
    } catch (error) {
      setNotice({ tone: 'danger', text: t(errorKey(error)) });
    } finally {
      setSaving(false);
    }
  };

  const save = () => {
    const cleanName = name.trim();
    if (cleanName.length < 2 || cleanName.length > 40) {
      setNotice({ tone: 'warning', text: t('auth.nameHint') });
      return;
    }
    void run(() => updateProfile(userId, { display_name: cleanName, city: city.trim() || null }));
  };

  // Turning off the last remaining role is not allowed.
  const toggleRole = (role: AppRole) => {
    const has = access.roles.includes(role);
    const next = has ? access.roles.filter((r) => r !== role) : [...access.roles, role];
    if (next.length === 0) {
      setNotice({ tone: 'warning', text: t('profile.oneRole') });
      return;
    }
    void run(() => setMyRoles(next));
  };

  return (
    <View style={styles.screen}>
    <SoftBackground />
    <EcHeader variant="home" title={t('tabs.profile')} titleIcon="person-circle-outline" />
    <ScrollView ref={scroll} contentOffset={{ x: 0, y: startY }} onScroll={(e) => (scrollY.current = e.nativeEvent.contentOffset.y)} scrollEventThrottle={32} style={styles.transparent} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets keyboardDismissMode="interactive">
      <View style={styles.hero}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('profile.changePhoto')} onPress={changeAvatar} disabled={avatarBusy}>
          <Avatar name={profile.display_name} size={68} uri={profile.avatar_url} />
          <View style={styles.avatarEdit}>{avatarBusy ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="camera" size={14} color="#fff" />}</View>
        </Pressable>
        <View style={styles.flex}>
          <Text style={styles.name} numberOfLines={1}>
            {profile.display_name}
          </Text>
          <Text style={styles.heroSub}>
            {level.current.name} • {formatPoints(profile.total_points)} EC
          </Text>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.round(level.progress * 100)}%`, backgroundColor: level.current.tint }]} />
          </View>
          <Text style={styles.muted}>{level.next ? `${level.next.name} için ${formatPoints(level.remaining)} EC kaldı` : 'En üst seviyedesin!'}</Text>
        </View>
      </View>

      {/* about me */}
      <View style={styles.bioBox}>
        <Text style={styles.fieldLabel}>{t('profile.about')}</Text>
        <TextInput
          value={bio}
          onChangeText={setBio}
          placeholder={t('profile.aboutHint')}
          placeholderTextColor={colors.textMuted}
          multiline
          maxLength={160}
          style={styles.bioInput}
        />
        <View style={styles.bioRow}>
          <Text style={styles.muted}>{bio.length}/160</Text>
          <Button label={t('profile.saveAbout')} variant="secondary" onPress={() => void run(() => saveBio(userId, bio))} />
        </View>
      </View>

      <View style={styles.stats}>
        <View style={styles.stat}>
          <MaterialCommunityIcons name="hand-heart-outline" size={26} color={ds.gradTo} />
          <View>
            <Text style={styles.statLabel}>{t('profile.contributions')}</Text>
            <Text style={styles.statValue}>{contributions}</Text>
          </View>
        </View>
        <View style={styles.stat}>
          <MaterialCommunityIcons name="recycle" size={26} color="#1E88B8" />
          <View>
            <Text style={styles.statLabel}>{t('profile.waste')}</Text>
            <Text style={styles.statValue}>{summary ? `${formatKg(summary.waste_kg)} kg` : '—'}</Text>
          </View>
        </View>
      </View>

      <Text style={styles.sectionHead}>{t('menu.achievements')}</Text>
      <LevelLadder earned={earned ?? profile.total_points} />

      {notice ? <Notice tone={notice.tone} text={notice.text} /> : null}
      {access.is_banned ? <Notice tone="danger" text={t('err.banned')} /> : null}

      <Button
        label={t('profile.notifications', { n: unread })}
        icon={unread > 0 ? 'notifications' : 'notifications-outline'}
        variant="secondary"
        onPress={() => router.push('/notifications')}
      />
      {access.is_municipality_admin ? (
        <Button
          label={t('panel.sectionPoints')}
          icon="people"
          variant="secondary"
          onPress={() => router.push({ pathname: '/municipality', params: { section: 'points' } })}
        />
      ) : null}
      {access.is_staff ? (
        <Button label={t('profile.panel')} icon="business" onPress={() => router.push('/municipality')} />
      ) : null}
      {access.is_moderator ? (
        <Button label={t('profile.moderation')} icon="shield-checkmark" variant="secondary" onPress={() => router.push('/moderation')} />
      ) : null}

      <SectionTitle>{t('profile.roles')}</SectionTitle>
      <View style={styles.card}>
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>{t('profile.observerDesc')}</Text>
          <Switch
            value={access.roles.includes('observer')}
            onValueChange={() => toggleRole('observer')}
            disabled={saving}
            trackColor={{ true: colors.primary }}
          />
        </View>
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>{t('profile.activistDesc')}</Text>
          <Switch
            value={access.roles.includes('activist')}
            onValueChange={() => toggleRole('activist')}
            disabled={saving}
            trackColor={{ true: colors.primary }}
          />
        </View>
      </View>

      <SectionTitle>{t('tabs.profile')}</SectionTitle>
      <Field label={t('profile.displayName')} value={name} onChangeText={setName} maxLength={40} autoCapitalize="words" />

      {/* City picker */}
      <Text style={styles.fieldLabel}>{t('profile.city')}</Text>
      <SelectField
        title={t('profile.chooseCity')}
        placeholder={t('profile.chooseCity')}
        icon="location-outline"
        value={city || null}
        options={CITY_OPTIONS}
        onChange={(c) => {
          // a city choice is saved right away (no need to press Save)
          setCity(c);
          if (userId) void run(() => updateProfile(userId, { city: c }));
        }}
      />

      <Button label={t('common.save')} onPress={save} loading={saving} />

      <View style={styles.card}>
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>{t('profile.hide')}</Text>
          <Switch
            value={profile.leaderboard_hidden}
            onValueChange={(value) => void run(() => updateProfile(userId, { leaderboard_hidden: value }))}
            disabled={saving}
            trackColor={{ true: colors.primary }}
          />
        </View>
      </View>

      <SectionTitle>{t('profile.language')}</SectionTitle>
      {languagePicker}
      {appearancePicker}

      {Platform.OS !== 'web' ? (
        <Button
          label={t('profile.locationSettings')}
          icon="location-outline"
          variant="ghost"
          onPress={() => void Linking.openSettings().catch(() => {})}
        />
      ) : null}
      <BlockedList userId={userId} />

      {/* the e-mail is shown here only, in the person's own account settings */}
      <SectionTitle>{t('profile.account')}</SectionTitle>
      <View style={styles.card}>
        <Text style={styles.fieldLabel}>{t('auth.email')}</Text>
        <Text style={styles.accountEmail}>{maskEmail(session?.user.email)}</Text>
      </View>
      <Button
        label={t('profile.delete')}
        icon="trash-outline"
        variant="ghost"
        onPress={() =>
          void (async () => {
            if (!(await confirm(t('profile.deleteConfirm'), t('profile.delete'), t('common.cancel')))) return;
            try {
              await deleteMyAccount();
              await signOut();
            } catch (error) {
              setNotice({ tone: 'danger', text: t(errorKey(error)) });
            }
          })()
        }
      />
      <Pressable accessibilityRole="button" accessibilityLabel={t('common.signOut')} onPress={() => void signOut()} style={({ pressed }) => [styles.signOut, pressed && { opacity: 0.85 }]}>
        <Ionicons name="log-out-outline" size={22} color={colors.danger} />
        <Text style={styles.signOutText}>{t('common.signOut')}</Text>
      </Pressable>
    </ScrollView>
    </View>
  );
}

/** People the user blocked in report chats, with a way to undo it. Hidden when there are none. */
function BlockedList({ userId }: { userId: string }) {
  const { t } = useI18n();
  const [list, setList] = useState<BlockedUser[]>([]);
  useFocusEffect(
    useCallback(() => {
      void fetchBlocked(userId).then(setList).catch(() => {});
    }, [userId]),
  );
  if (list.length === 0) return null;
  return (
    <View style={{ gap: spacing.xs }}>
      <SectionTitle>{t('profile.blocked')}</SectionTitle>
      {list.map((b) => (
        <View key={b.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
          <Text style={{ flex: 1, color: colors.text }}>{b.name ?? t('common.deletedUser')}</Text>
          <Button
            label={t('profile.unblock')}
            variant="ghost"
            onPress={() => void unblockUser(b.id, userId).then(() => setList((l) => l.filter((x) => x.id !== b.id))).catch(() => {})}
          />
        </View>
      ))}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  modeRow: { flexDirection: 'row', gap: 8 },
  modeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 42, borderWidth: 1, borderColor: ds.cardBorder, backgroundColor: paper },
  modeBtnOn: { backgroundColor: ds.gradTo, borderColor: ds.gradTo },
  modeText: { fontSize: 14, fontWeight: '700', color: ds.ink },
  avatarEdit: { position: 'absolute', right: -2, bottom: -2, width: 26, height: 26, borderRadius: 13, backgroundColor: ds.gradTo, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: ds.cardBorder },
  bioBox: { gap: 6 },
  bioInput: { minHeight: 70, borderWidth: 1, borderColor: ds.cardBorder, backgroundColor: paper, padding: 10, fontSize: 14, color: ds.ink, textAlignVertical: 'top' },
  bioRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  langBox: { backgroundColor: paper, borderWidth: 1, borderColor: ds.cardBorder },
  langRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, height: 48 },
  langCurrent: { flex: 1, fontSize: 15, fontWeight: '800', color: ds.ink },
  langOption: { paddingHorizontal: 42, height: 44, justifyContent: 'center', borderTopWidth: 1, borderTopColor: ds.cardBorder },
  langOptionText: { fontSize: 15, color: ds.ink },
  screen: { flex: 1, backgroundColor: ds.bgMid },
  transparent: { flex: 1, backgroundColor: 'transparent' },
  flex: { flex: 1 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 0, backgroundColor: glassBg(0.88), borderWidth: 1, borderColor: ds.cardBorder, ...softShadow },
  heroSub: { fontSize: 14, fontWeight: '700', color: ds.sub, marginTop: 2 },
  track: { height: 8, borderRadius: 0, backgroundColor: '#E1ECE7', overflow: 'hidden', marginVertical: 6 },
  fill: { height: '100%', borderRadius: 0, backgroundColor: ds.gradFrom },
  statLabel: { fontSize: 12, color: ds.sub, fontWeight: '600' },
  sectionHead: { fontSize: 17, fontWeight: '800', color: ds.ink, marginTop: 4 },
  badges: { flexDirection: 'row', gap: 10 },
  badge: { flex: 1, alignItems: 'center', gap: 6 },
  badgeIcon: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontSize: 11.5, fontWeight: '700', color: ds.ink, textAlign: 'center' },
  content: { padding: spacing.lg, paddingBottom: 110, gap: spacing.md, flexGrow: 1 },
  accountEmail: { fontSize: 15, fontWeight: '700', color: ds.ink },
  signOut: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 56, marginTop: 8, borderWidth: 2, borderColor: colors.danger, backgroundColor: paper },
  signOutText: { fontSize: 17, fontWeight: '800', color: colors.danger },
  guestActions: { gap: spacing.sm, alignSelf: 'stretch', marginTop: spacing.md },
  header: { gap: 2 },
  name: { fontSize: 21, fontWeight: '900', color: ds.ink },
  muted: { fontSize: font.small, color: colors.textMuted },
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 0,
    backgroundColor: glassBg(0.88),
    borderWidth: 1,
    borderColor: ds.cardBorder,
    ...softShadow,
  },
  statValue: { fontSize: 20, fontWeight: '900', color: ds.ink },
  card: {
    padding: spacing.md,
    gap: spacing.md,
    borderRadius: 0,
    backgroundColor: glassBg(0.88),
    borderWidth: 1,
    borderColor: ds.cardBorder,
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  switchLabel: { flex: 1, fontSize: font.body, color: colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  fieldLabel: { fontSize: font.small, fontWeight: '700', color: colors.textMuted },
  cityBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderRadius: 0,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cityBtnText: { fontSize: font.body, color: colors.text, fontWeight: '600' },
  cityPlaceholder: { color: colors.textMuted, fontWeight: '400' },
  cityGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
}));
