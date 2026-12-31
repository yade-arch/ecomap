// Municipality panel: summary numbers, the case queue and a CSV export.
// Municipality admins also get "Vatandaş Puan Yönetimi" (live EcoPuan management + audit log)
// and "Gizli Hazine" (time-limited bonus zones). Everyone in a municipality team can read reward QR codes. Cases are handled in the report screen.
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from 'react-native';

import { MysteryAdminPanel } from '@/earthcare/components/mystery-admin-panel';
import { PointsAdminPanel } from '@/earthcare/components/points-admin-panel';
import { QrAdminPanel } from '@/earthcare/components/qr-admin-panel';
import { formatDateTime, type StringKey, useI18n } from '@/i18n';
import { fetchMuniReports, fetchMuniStats } from '@/lib/api';
import { TR_CITIES } from '@/lib/config';
import { SelectField } from '@/ui/select';
import { errorKey } from '@/lib/errors';
import { publicPhotoUrl } from '@/lib/supabase';
import type { MuniStats, Report } from '@/lib/types';
import { MuniBadge } from '@/municipal/MuniSection';
import { useAuth } from '@/providers/auth';
import { Button, Chip, EmptyView, LoadingView, Notice, SeverityBadge } from '@/ui/components';
import { colors, font, radius, spacing } from '@/ui/theme';
import { themed } from '@/ui/mode';

const CITY_OPTIONS = TR_CITIES.map((c) => ({ value: c as string, label: c }));

type Filter = 'open' | 'mine' | 'closed' | 'all';
type Section = 'reports' | 'points' | 'qr' | 'drops';
const SECTIONS: { key: Section; icon: 'map-outline' | 'people-outline' | 'qr-code-outline' | 'star-outline'; label: StringKey }[] = [
  { key: 'reports', icon: 'map-outline', label: 'panel.sectionReports' },
  { key: 'points', icon: 'people-outline', label: 'panel.sectionPoints' },
  { key: 'qr', icon: 'qr-code-outline', label: 'panel.sectionQr' },
  { key: 'drops', icon: 'star-outline', label: 'panel.sectionDrops' },
];
const FILTERS: { key: Filter; label: StringKey }[] = [
  { key: 'open', label: 'panel.open' },
  { key: 'mine', label: 'panel.mine' },
  { key: 'closed', label: 'panel.closed' },
  { key: 'all', label: 'panel.all' },
];

// Quote a CSV value if it contains a comma, quote, semicolon or newline.
function csvCell(value: unknown): string {
  const text = value == null ? '' : String(value);
  return /[",\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export default function MunicipalityScreen() {
  const { t, language } = useI18n();
  const { userId, profile, access } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams<{ section?: string }>();
  const [section, setSection] = useState<Section>(
    params.section === 'points' || params.section === 'qr' || params.section === 'drops' ? params.section : 'reports',
  );
  const [filter, setFilter] = useState<Filter>('open');
  const [reports, setReports] = useState<Report[]>([]);
  const [stats, setStats] = useState<MuniStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // City filter: default = user's own city; null = all cities
  const [cityFilter, setCityFilter] = useState<string | null>(profile?.city ?? null);

  const load = useCallback(async () => {
    try {
      const [r, s] = await Promise.all([fetchMuniReports(filter, userId, cityFilter), fetchMuniStats()]);
      setReports(r);
      setStats(s);
      setError(null);
    } catch (e) {
      setError(t(errorKey(e)));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filter, userId, cityFilter, t]);

  // Only staff can read the case queue; for anyone else the server refuses muni_stats (401/403),
  // so don't call it at all — the screen shows the lock message below instead.
  const isStaff = !!access.is_staff;
  useFocusEffect(
    useCallback(() => {
      if (isStaff) void load();
    }, [isStaff, load]),
  );

  // Points and Hidden Treasure are only for municipality admins; reading QR codes is for the whole team.
  const showPoints = !!access.is_municipality_admin;
  const canReadQr = access.is_admin || (access.municipality_ids?.length ?? 0) > 0;
  const sections = SECTIONS.filter((s) => s.key === 'reports' || (s.key === 'qr' ? canReadQr : showPoints));
  const segment = sections.length > 1 ? (
    <View style={styles.segment} accessibilityRole="tablist">
      {sections.map(({ key, icon, label }) => (
        <Pressable
          key={key}
          accessibilityRole="tab"
          accessibilityState={{ selected: section === key }}
          onPress={() => setSection(key)}
          style={[styles.segmentBtn, section === key && styles.segmentBtnOn]}>
          <Ionicons
            name={icon}
            size={16}
            color={section === key ? colors.primaryDark : colors.textMuted}
          />
          <Text style={[styles.segmentText, section === key && styles.segmentTextOn]} numberOfLines={1}>
            {t(label)}
          </Text>
        </Pressable>
      ))}
    </View>
  ) : null;

  if (!access.is_staff && !showPoints) return <EmptyView icon="lock-closed-outline" text={t('mod.notStaff')} />;
  if (sections.length > 1 && section !== 'reports' && sections.some((s) => s.key === section)) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets keyboardDismissMode="interactive">
        {segment}
        {section === 'drops' ? <MysteryAdminPanel /> : section === 'qr' ? <QrAdminPanel /> : <PointsAdminPanel />}
      </ScrollView>
    );
  }
  if (loading) return <LoadingView label={t('common.loading')} />;

  // Export the current list as CSV through the phone's share sheet (Excel, mail...).
  const exportCsv = () => {
    const header = ['code', 'created_at', 'group', 'type', 'severity', 'muni_status', 'address', 'latitude', 'longitude', 'supports', 'due_at'];
    const rows = reports.map((r) =>
      [r.public_code, r.created_at, r.issue_group, r.issue_type ?? r.ai_category, r.severity, r.muni_status, r.address ?? r.city, r.latitude, r.longitude, r.supports_count, r.due_at]
        .map(csvCell)
        .join(','),
    );
    void Share.share({ title: 'EarthCare.csv', message: [header.join(','), ...rows].join('\n') }).catch(() => {});
  };

  const hours = (n: number | null | undefined) => (n == null ? '–' : t('panel.hours', { n }));
  // Summary tiles: totals, overdue cases and median response / resolution times.
  const tiles: { label: string; value: string | number; danger?: boolean }[] = stats
    ? [
        { label: t('panel.total'), value: stats.total },
        { label: t('panel.open'), value: ['submitted', 'accepted', 'assigned', 'in_progress', 'resolved', 'reopened'].reduce((a, k) => a + (stats.by_status[k] ?? 0), 0) },
        { label: t('muni.verified'), value: stats.by_status.verified ?? 0 },
        { label: t('panel.overdue'), value: stats.overdue, danger: stats.overdue > 0 },
        { label: t('panel.firstResponse'), value: hours(stats.median_first_response_h) },
        { label: t('panel.resolution'), value: hours(stats.median_resolution_h) },
      ]
    : [];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="interactive"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={colors.primary}
          onRefresh={() => {
            setRefreshing(true);
            void load();
          }}
        />
      }>
      {segment}
      <Notice tone="info" text={t('panel.pilotNote')} />
      {error ? <Notice tone="danger" text={error} /> : null}

      <View style={styles.tiles}>
        {tiles.map((tile) => (
          <View key={tile.label} style={styles.tile}>
            <Text style={[styles.tileValue, tile.danger && styles.danger]}>{tile.value}</Text>
            <Text style={styles.muted}>{tile.label}</Text>
          </View>
        ))}
      </View>

      {/* City selector */}
      <SelectField
        title={t('panel.allCities')}
        icon="location-outline"
        value={cityFilter ?? ''}
        options={[{ value: '', label: t('panel.allCities') }, ...CITY_OPTIONS]}
        onChange={(c) => setCityFilter(c || null)}
      />

      <View style={styles.chips}>
        {FILTERS.map((f) => (
          <Chip key={f.key} label={t(f.label)} selected={filter === f.key} onPress={() => setFilter(f.key)} />
        ))}
      </View>

      {reports.length === 0 ? <Text style={styles.muted}>{t('panel.empty')}</Text> : null}
      {reports.map((r) => {
        const overdue = !!r.due_at && new Date(r.due_at) < new Date() && r.muni_status !== 'verified';
        return (
          <Pressable
            key={r.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/report/[id]', params: { id: r.id } })}
            style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
            <Image source={{ uri: publicPhotoUrl('report-photos', r.photo_path) }} style={styles.thumb} contentFit="cover" />
            <View style={styles.cardBody}>
              <Text style={styles.code}>{r.public_code}</Text>
              <Text style={styles.title} numberOfLines={1}>
                {r.issue_type ? t(`issue.${r.issue_type}` as StringKey) : t(`group.${r.issue_group}`)}
              </Text>
              <View style={styles.badges}>
                <MuniBadge status={r.muni_status} />
                <SeverityBadge severity={r.severity} t={t} />
              </View>
              <Text style={[styles.muted, overdue && styles.danger]} numberOfLines={1}>
                {overdue ? `${t('staff.overdue')} · ` : ''}
                {[r.address ?? r.city, formatDateTime(r.created_at, language)].filter(Boolean).join(' · ')}
              </Text>
            </View>
          </Pressable>
        );
      })}

      {reports.length > 0 ? <Button label={t('panel.export')} icon="share-outline" variant="secondary" onPress={exportCsv} /> : null}
      {access.is_moderator ? (
        <Button label={t('profile.moderation')} icon="shield-checkmark" variant="ghost" onPress={() => router.push('/moderation')} />
      ) : null}
    </ScrollView>
  );
}

const styles = themed(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { padding: spacing.md, gap: spacing.md },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    flexBasis: '31%',
    flexGrow: 1,
    padding: spacing.md,
    borderRadius: 0,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 2,
  },
  tileValue: { fontSize: font.title, fontWeight: '700', color: colors.primaryDark },
  danger: { color: colors.danger },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.sm,
    borderRadius: 0,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: { opacity: 0.8 },
  thumb: { width: 84, height: 84, borderRadius: radius.md, backgroundColor: colors.surface },
  cardBody: { flex: 1, gap: 4 },
  code: { fontSize: font.small, fontWeight: '700', color: colors.textMuted },
  title: { fontSize: font.body, fontWeight: '700', color: colors.text },
  badges: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
  muted: { fontSize: font.small, color: colors.textMuted },
  cityBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: 0,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  cityBtnText: { flex: 1, fontSize: font.body, color: colors.text, fontWeight: '600' },
  cityGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  segment: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: colors.background,
    borderRadius: 0,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentBtn: {
    flexGrow: 1,
    flexBasis: '45%', // two per row, so four labels fit on a phone
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.sm,
    borderRadius: 0,
  },
  segmentBtnOn: { backgroundColor: colors.primarySoft },
  segmentText: { fontSize: font.small, fontWeight: '600', color: colors.textMuted },
  segmentTextOn: { color: colors.primaryDark },
}));
