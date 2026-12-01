// Map tab (home screen): every report as a coloured pin, filters, "nearest open report",
// live Gizli Hazine zones and the button for a new report. Updates live through Supabase Realtime.

import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ds, softShadow } from '@/earthcare/components/design';
import { ECOPUAN_HOME } from '@/earthcare/components/ui';
import { dropEnd, dropLabel, formatRemaining, useDrops } from '@/earthcare/mystery';
import { useEcPoints } from '@/earthcare/points-context';
import { useI18n } from '@/i18n';
import { fetchReports } from '@/lib/api';
import { type Coords, distanceMeters, formatDistance, getCurrentCoords } from '@/lib/geo';
import { publicPhotoUrl, supabase } from '@/lib/supabase';
import type { Report } from '@/lib/types';
import PollutionMap from '@/map/PollutionMap';
import type { MapFocus, MapMarker, MapZone, MarkerKind } from '@/map/types';
import { useAuth } from '@/providers/auth';
import { Button, Notice, SeverityBadge, StatusBadge } from '@/ui/components';
import { colors, font, radius, shadow, spacing } from '@/ui/theme';

type Filter = 'all' | 'active' | 'resolved' | 'cleaned';

const isResolved = (r: Report) => r.muni_status === 'resolved' || r.muni_status === 'verified';

// Pin colour: cleaned / waiting for review, otherwise the severity (low, medium, high).
function markerKind(report: Report): MarkerKind {
  if (report.report_status === 'cleaned') return 'cleaned';
  if (report.report_status === 'pending_review') return 'pending';
  return report.severity;
}

export default function MapScreen() {
  const { t } = useI18n();
  const { userId, profile } = useAuth();
  const { balance: liveBalance } = useEcPoints();
  const { active: drops, now } = useDrops();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [me, setMe] = useState<Coords | null>(null);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  // Gizli Hazine zones drawn as circles on the map.
  const zones = useMemo<MapZone[]>(
    () =>
      drops.map((d) => ({
        id: d.id,
        latitude: d.latitude,
        longitude: d.longitude,
        radius: d.radius_m,
        label: dropLabel(d),
        title: `${dropLabel(d)} EcoPuan • ${d.title}`,
      })),
    [drops],
  );
  const focusKey = useRef(0);
  const centredOnce = useRef(false);

  const load = useCallback(async () => {
    try {
      setReports(await fetchReports());
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  // Reload whenever the screen comes back into view (e.g. after creating a report).
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Live updates: any change to a report refreshes the list (debounced).
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const channel = supabase
      .channel('map-reports')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pollution_reports' }, () => {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => void load(), 600);
      })
      .subscribe();
    return () => {
      if (timer) clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [load, userId]);

  const moveTo = useCallback((coords: Coords, zoomedIn: boolean) => {
    focusKey.current += 1;
    setFocus({ ...coords, zoomedIn, key: focusKey.current });
  }, []);

  const locate = useCallback(async (): Promise<Coords | null> => {
    setLocating(true);
    const coords = await getCurrentCoords();
    setLocating(false);
    if (!coords) {
      setMessage(t('map.locationDenied'));
      return null;
    }
    setMessage(null);
    setMe(coords);
    return coords;
  }, [t]);

  // Apply the filter chips (all / open / cleaned).
  const visible = useMemo(
    () =>
      reports.filter((r) =>
        filter === 'all'
          ? true
          : filter === 'cleaned'
            ? r.report_status === 'cleaned'
            : filter === 'resolved'
              ? r.report_status !== 'cleaned' && isResolved(r)
              : r.report_status !== 'cleaned' && !isResolved(r),
      ),
    [reports, filter],
  );

  const markers = useMemo<MapMarker[]>(
    () => visible.map((r) => ({ id: r.id, latitude: r.latitude, longitude: r.longitude, kind: markerKind(r) })),
    [visible],
  );

  const selected = useMemo(() => reports.find((r) => r.id === selectedId) ?? null, [reports, selectedId]);

  const centreOnMe = async () => {
    const coords = await locate();
    if (coords) moveTo(coords, false);
  };

  // Find the closest report that still needs cleaning and zoom to it.
  const findNearest = async () => {
    const coords = me ?? (await locate());
    if (!coords) return;
    const open = reports.filter((r) => ['active', 'cleanup_in_progress'].includes(r.report_status));
    if (open.length === 0) {
      setMessage(t('map.noActive'));
      return;
    }
    let nearest = open[0];
    let best = distanceMeters(coords, nearest);
    for (const r of open) {
      const d = distanceMeters(coords, r);
      if (d < best) {
        best = d;
        nearest = r;
      }
    }
    setFilter((f) => (f === 'cleaned' ? 'all' : f));
    setSelectedId(nearest.id);
    moveTo(nearest, true);
  };

  // First time the map opens: if location is already allowed, centre on the user once.
  useEffect(() => {
    if (centredOnce.current) return;
    centredOnce.current = true;
    void (async () => {
      const coords = await getCurrentCoords();
      if (coords) {
        setMe(coords);
        moveTo(coords, false);
      }
    })();
  }, [moveTo]);

  // Reporting needs an account, so guests are sent to sign in first.
  const openNew = () => {
    if (!userId) router.push('/auth/sign-in');
    else router.push('/report/new');
  };

  return (
    <View style={styles.screen}>
      <PollutionMap
        markers={markers}
        focus={focus}
        showsUserLocation={!!me}
        userLocation={me}
        onMarkerPress={setSelectedId}
        onMapPress={() => setSelectedId(null)}
        zones={zones}
        onZonePress={(id) => {
          const d = drops.find((x) => x.id === id);
          if (d) moveTo({ latitude: d.latitude, longitude: d.longitude }, true);
        }}
      />

      <View style={[styles.top, { paddingTop: insets.top + spacing.sm }]} pointerEvents="box-none">
        <View style={styles.headerCard}>
          <Pressable accessibilityRole="button" accessibilityLabel="Ana ekrana dön" onPress={() => router.navigate(ECOPUAN_HOME)} hitSlop={8} style={styles.headerBack}>
            <Ionicons name="chevron-back" size={22} color={ds.ink} />
          </Pressable>
          <Text style={styles.headerTitle} numberOfLines={1} accessibilityRole="header">
            {t('map.title')}
          </Text>
          {profile ? (
            // Live EcoPuan balance; opens the EARTHCARE points & rewards module.
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.points', { n: liveBalance ?? profile.total_points })}
              accessibilityHint="EcoPuan ve ödüller"
              onPress={() => router.navigate(ECOPUAN_HOME)}
              style={({ pressed }) => [styles.points, pressed && styles.pressed]}>
              <Ionicons name="leaf" size={15} color={ds.gradTo} />
              <Text style={styles.pointsLabel}>{liveBalance ?? profile.total_points}</Text>
            </Pressable>
          ) : (
            <View style={styles.headerBack} />
          )}
        </View>
        <View style={styles.filters} pointerEvents="box-none">
          {(
            [
              ['all', t('map.filterAll')],
              ['active', t('map.filterActive')],
              ['resolved', t('map.filterResolved')],
              ['cleaned', t('map.filterCleaned')],
            ] as [Filter, string][]
          ).map(([key, label]) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityState={{ selected: filter === key }}
              onPress={() => setFilter(key)}
              style={[styles.filterChip, filter === key && styles.filterChipOn]}>
              <Text style={[styles.filterText, filter === key && styles.filterTextOn]} numberOfLines={1}>
                {label}
              </Text>
            </Pressable>
          ))}
          {loading ? <ActivityIndicator color={colors.primary} /> : null}
        </View>
        {drops.slice(0, 2).map((d) => (
          // Gizli Hazine: live zone with countdown; tap to fly there.
          <Pressable
            key={d.id}
            accessibilityRole="button"
            accessibilityLabel={`${dropLabel(d)} EcoPuan Bölgesi, ${d.title}, kalan süre ${formatRemaining(dropEnd(d) - now)}`}
            onPress={() => moveTo({ latitude: d.latitude, longitude: d.longitude }, true)}
            style={({ pressed }) => [styles.drop, pressed && styles.pressed]}>
            <View style={styles.dropBadge}>
              <Ionicons name="star" size={14} color="#FFFFFF" />
            </View>
            <View style={styles.dropBody}>
              <Text style={styles.dropTitle} numberOfLines={1}>
                {dropLabel(d)} EcoPuan Bölgesi • Kalan Süre: {formatRemaining(dropEnd(d) - now)}
              </Text>
              <Text style={styles.dropSub} numberOfLines={1}>
                {d.title}
              </Text>
            </View>
            <Ionicons name="locate" size={18} color="#92400E" />
          </Pressable>
        ))}
        {failed ? (
          <View style={styles.banner}>
            <Notice tone="danger" text={t('map.loadError')} />
            <Button label={t('common.retry')} variant="secondary" onPress={() => void load()} />
          </View>
        ) : null}
        {message ? (
          <Pressable onPress={() => setMessage(null)} style={styles.banner}>
            <Notice tone="warning" text={message} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.bottom} pointerEvents="box-none">
        <View style={styles.fabs} pointerEvents="box-none">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('map.findNearest')}
            onPress={findNearest}
            style={({ pressed }) => [styles.fabSmall, pressed && styles.pressed]}>
            {locating ? <ActivityIndicator color={ds.gradTo} /> : <Ionicons name="navigate" size={21} color={ds.gradTo} />}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Konumum"
            onPress={centreOnMe}
            style={({ pressed }) => [styles.fabSmall, pressed && styles.pressed]}>
            <Ionicons name="locate" size={22} color={colors.text} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('map.newReport')}
            onPress={openNew}
            style={({ pressed }) => [styles.fab, pressed && styles.pressed]}>
            <Ionicons name="camera" size={26} color={colors.textOnPrimary} />
          </Pressable>
        </View>

        {selected ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/report/[id]', params: { id: selected.id } })}
            style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
            <Image
              source={{ uri: publicPhotoUrl('report-photos', selected.photo_path) }}
              style={styles.cardPhoto}
              contentFit="cover"
              transition={150}
            />
            <View style={styles.cardBody}>
              <View style={styles.cardBadges}>
                <StatusBadge status={selected.report_status} t={t} />
                <SeverityBadge severity={selected.severity} t={t} />
              </View>
              <Text style={styles.cardTitle} numberOfLines={1}>
                {t(`category.${selected.ai_category ?? 'unknown'}`)}
              </Text>
              {selected.address ?? selected.city ? (
                <Text style={styles.cardMeta} numberOfLines={1}>
                  {selected.address ?? selected.city}
                </Text>
              ) : null}
              {me ? (
                <View style={styles.cardDistance}>
                  <Ionicons name="location" size={13} color={ds.gradTo} />
                  <Text style={styles.cardDistanceText}>{formatDistance(distanceMeters(me, selected))}</Text>
                </View>
              ) : null}
            </View>
            <View style={styles.cardGo}>
              <Ionicons name="chevron-forward" size={18} color="#fff" />
            </View>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  drop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: '#FFFBEB',
    borderColor: '#F59E0B',
    borderWidth: 1.5,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    ...shadow,
  },
  dropBadge: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#F59E0B', alignItems: 'center', justifyContent: 'center' },
  dropBody: { flex: 1 },
  dropTitle: { fontSize: font.small, fontWeight: '800', color: '#92400E' },
  dropSub: { fontSize: font.small, color: '#78350F' },
  screen: { flex: 1, backgroundColor: colors.surface },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: spacing.md, gap: spacing.sm },
  headerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 22,
    paddingHorizontal: 8,
    paddingVertical: 8,
    ...softShadow,
  },
  headerBack: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '800', color: ds.ink },
  points: {
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    backgroundColor: '#ECFBF1',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pointsLabel: { fontSize: font.small, fontWeight: '800', color: ds.ink },
  filters: { flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.96)', borderRadius: 999, padding: 5, alignSelf: 'flex-start', maxWidth: '100%', ...softShadow },
  filterChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: '#DCEAE3', backgroundColor: '#fff' },
  filterChipOn: { backgroundColor: ds.gradTo, borderColor: ds.gradTo },
  filterText: { fontSize: 13, fontWeight: '700', color: ds.ink },
  filterTextOn: { color: '#fff' },
  banner: { gap: spacing.sm },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: spacing.md, gap: spacing.md },
  fabs: { alignItems: 'flex-end', gap: spacing.md },
  fabSmall: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    ...softShadow,
  },
  fab: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: ds.gradTo,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: 10,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: ds.cardBorder,
    ...softShadow,
  },
  cardPhoto: { width: 84, height: 84, borderRadius: 18, backgroundColor: colors.surface },
  cardBody: { flex: 1, gap: 3 },
  cardBadges: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
  cardTitle: { fontSize: 16, fontWeight: '800', color: ds.ink },
  cardMeta: { fontSize: font.small, color: ds.sub },
  cardDistance: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  cardDistanceText: { fontSize: font.small, fontWeight: '700', color: ds.gradTo },
  cardGo: { width: 34, height: 34, borderRadius: 17, backgroundColor: ds.gradTo, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8 },
});
