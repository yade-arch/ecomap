// Liderlik: users ranked by total EcoPuan, filterable by all / my country / one city.
// Users who chose to hide themselves are filtered out in the query. (The data has totals only, so
// there are no weekly / monthly tabs: nothing is shown that the server does not provide.)
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, ds, PageTitle, softShadow, SoftBackground } from '@/earthcare/components/design';
import { useEcPoints } from '@/earthcare/points-context';
import { formatKg, formatPoints } from '@/earthcare/theme';
import { useI18n } from '@/i18n';
import { fetchLeaderboard, fetchMyRank } from '@/lib/api';
import { TR_CITIES } from '@/lib/config';
import type { LeaderboardEntry } from '@/lib/types';
import { useAuth } from '@/providers/auth';
import { Button, Chip, EmptyView, LoadingView } from '@/ui/components';
import { glassBg, paper } from '@/ui/mode';

// Gold, silver, bronze for the top three rows.
const MEDALS = ['#F2B705', '#A7B1BA', '#C77B3A'];

type ScopeMode = 'all' | 'country' | 'city';

export default function LeaderboardScreen() {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { userId, profile } = useAuth();
  const { summary } = useEcPoints();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [rank, setRank] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [scopeMode, setScopeMode] = useState<ScopeMode>('all');
  const [selectedCity, setSelectedCity] = useState<string | null>(profile?.city ?? null);
  const [showCityPicker, setShowCityPicker] = useState(false);

  // List and my own rank are fetched in parallel; a failing rank call should not break the list.
  const load = useCallback(async () => {
    try {
      const city = scopeMode === 'city' ? selectedCity : null;
      const country = scopeMode === 'country' ? (profile?.country ?? 'TR') : null;
      const [list, mine] = await Promise.all([fetchLeaderboard(city, country), userId ? fetchMyRank().catch(() => null) : null]);
      setEntries(list);
      setRank(mine);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId, profile, scopeMode, selectedCity]);

  // Refresh every time the tab is opened, so new points show up right away.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const title = <PageTitle icon="podium-outline" title={t('tabs.leaderboard')} top={insets.top} />;

  if (loading) return <LoadingView label={t('common.loading')} />;
  if (failed) {
    return (
      <View style={styles.screen}>
        <SoftBackground />
        {title}
        <EmptyView icon="cloud-offline-outline" text={t('err.network')} action={<Button label={t('common.retry')} variant="secondary" onPress={() => void load()} />} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <SoftBackground />
      {title}
      <FlatList
        style={styles.list}
        contentContainerStyle={styles.content}
        data={entries}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={ds.gradTo}
            onRefresh={() => {
              setRefreshing(true);
              void load();
            }}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            {/* scope: segmented control */}
            <View style={styles.segment}>
              {(['all', 'country', 'city'] as ScopeMode[]).map((s) => (
                <Pressable
                  key={s}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: scopeMode === s }}
                  onPress={() => {
                    setScopeMode(s);
                    if (s === 'city' && !selectedCity) setShowCityPicker(true);
                  }}
                  style={[styles.segmentItem, scopeMode === s && styles.segmentOn]}>
                  <Text style={[styles.segmentText, scopeMode === s && styles.segmentTextOn]}>{t(`board.scope_${s}` as never)}</Text>
                </Pressable>
              ))}
            </View>

            {scopeMode === 'city' ? (
              <Pressable accessibilityRole="button" style={styles.cityBtn} onPress={() => setShowCityPicker((v) => !v)}>
                <Ionicons name="location-outline" size={16} color={ds.gradTo} />
                <Text style={styles.cityBtnText}>{selectedCity ?? t('board.chooseCity')}</Text>
                <Ionicons name={showCityPicker ? 'chevron-up' : 'chevron-down'} size={16} color={ds.sub} />
              </Pressable>
            ) : null}
            {scopeMode === 'city' && showCityPicker ? (
              <ScrollView style={styles.cityList} nestedScrollEnabled showsVerticalScrollIndicator={false}>
                <View style={styles.cityGrid}>
                  {TR_CITIES.map((city) => (
                    <Chip
                      key={city}
                      label={city}
                      selected={selectedCity === city}
                      onPress={() => {
                        setSelectedCity(city);
                        setShowCityPicker(false);
                      }}
                    />
                  ))}
                </View>
              </ScrollView>
            ) : null}

            {rank && profile ? (
              <View style={styles.mine}>
                <View style={styles.mineRank}>
                  <Text style={styles.mineRankText}>#{rank}</Text>
                </View>
                <View style={styles.flex}>
                  <Text style={styles.mineLabel}>{t('board.myRank', { n: rank })}</Text>
                  <Text style={styles.mineSub}>{formatPoints(profile.total_points)} EcoPuan</Text>
                </View>
                <Ionicons name="trophy" size={26} color="#F2B705" />
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={<EmptyView icon="trophy-outline" text={t('board.empty')} />}
        ListFooterComponent={
          userId && summary ? (
            <View style={styles.impact} accessible accessibilityLabel={`Toplam ${formatKg(summary.waste_kg)} kilogram atık topladın`}>
              <View style={styles.impactIcon}>
                <Ionicons name="earth" size={30} color="#fff" />
              </View>
              <View style={styles.flex}>
                <Text style={styles.impactLabel}>Toplam etkin</Text>
                <Text style={styles.impactValue}>{formatKg(summary.waste_kg)} kg</Text>
                <Text style={styles.impactSub}>atık topladın</Text>
              </View>
              <Ionicons name="bar-chart" size={40} color={ds.gradFrom} />
            </View>
          ) : undefined
        }
        renderItem={({ item, index }) => {
          const mine = item.id === userId;
          const meta = [item.city, t('board.reports', { n: item.reports_count }), t('board.cleans', { n: item.cleans_count })].filter(Boolean);
          return (
            <View style={[styles.row, mine && styles.rowMine]} accessible accessibilityLabel={`${index + 1}. ${item.display_name}, ${item.total_points} EcoPuan`}>
              <View style={[styles.rank, index < 3 && { backgroundColor: MEDALS[index] }]}>
                <Text style={[styles.rankText, index < 3 && styles.rankTextTop]}>{index + 1}</Text>
              </View>
              <Avatar name={item.display_name} size={42} uri={item.avatar_url} />
              <View style={styles.body}>
                <Text style={styles.name} numberOfLines={1}>
                  {item.display_name}
                </Text>
                <Text style={styles.points}>{formatPoints(item.total_points)} Puan</Text>
                <Text style={styles.meta} numberOfLines={1}>
                  {meta.join(' · ')}
                </Text>
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ds.bgMid },
  flex: { flex: 1 },
  list: { flex: 1, backgroundColor: 'transparent' },
  content: { paddingHorizontal: 16, paddingBottom: 24, gap: 10, width: '100%', maxWidth: 640, alignSelf: 'center' },
  header: { gap: 12, marginBottom: 2 },
  segment: { flexDirection: 'row', backgroundColor: glassBg(0.75), borderRadius: 0, padding: 4, gap: 4 },
  segmentItem: { flex: 1, paddingVertical: 9, borderRadius: 0, alignItems: 'center' },
  segmentOn: { backgroundColor: paper, ...softShadow },
  segmentText: { fontSize: 13.5, fontWeight: '700', color: ds.sub },
  segmentTextOn: { color: ds.ink },
  cityBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 0, backgroundColor: paper, borderWidth: 1, borderColor: ds.cardBorder },
  cityBtnText: { flex: 1, fontSize: 15, fontWeight: '700', color: ds.ink },
  cityList: { maxHeight: 220 },
  cityGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  mine: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 0, backgroundColor: ds.gradTo, ...softShadow },
  mineRank: { width: 52, height: 52, borderRadius: 26, backgroundColor: glassBg(0.2), alignItems: 'center', justifyContent: 'center' },
  mineRankText: { color: '#fff', fontWeight: '900', fontSize: 17 },
  mineLabel: { color: '#fff', fontWeight: '800', fontSize: 15.5 },
  mineSub: { color: '#D9F7E6', fontSize: 13, fontWeight: '600', marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 0, backgroundColor: glassBg(0.88), borderWidth: 1, borderColor: ds.cardBorder, ...softShadow },
  rowMine: { borderColor: ds.gradFrom, borderWidth: 2 },
  rank: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#E8EFEC', alignItems: 'center', justifyContent: 'center' },
  rankText: { fontWeight: '800', color: ds.sub },
  rankTextTop: { color: '#fff' },
  body: { flex: 1 },
  impact: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, marginTop: 6, borderRadius: 0, backgroundColor: glassBg(0.88), borderWidth: 1, borderColor: ds.cardBorder, ...softShadow },
  impactIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#1E9BB8', alignItems: 'center', justifyContent: 'center' },
  impactLabel: { fontSize: 12.5, fontWeight: '700', color: ds.sub },
  impactValue: { fontSize: 24, fontWeight: '900', color: '#0B4A5C' },
  impactSub: { fontSize: 12.5, color: ds.sub },
  name: { fontSize: 15.5, fontWeight: '800', color: ds.ink },
  points: { fontSize: 13, fontWeight: '700', color: ds.gradTo, marginTop: 1 },
  meta: { fontSize: 12, color: ds.sub, marginTop: 1 },
});
