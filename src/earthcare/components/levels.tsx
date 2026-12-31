// The badge ladder drawn the same way on Profile and Başarılarım: reached levels are coloured,
// the ones not reached yet are grey and locked. Data comes only from levels.ts + the live total.
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { type EcLevel, LEVELS, levelFor } from '@/earthcare/levels';
import { formatPoints } from '@/earthcare/theme';
import { glassBg, isDark, themed } from '@/ui/mode';

import { ds, softShadow } from './design';

const locked = themed(() => ({ bg: isDark ? '#24352D' : '#E3EAE7', fg: isDark ? '#5E7369' : '#9AAAA4' }));

/** One round badge: coloured when reached, grey with a lock otherwise. */
export function LevelBadge({ level, reached, size = 52 }: { level: EcLevel; reached: boolean; size?: number }) {
  return (
    <View style={[styles.badge, { width: size, height: size, borderRadius: size / 2, backgroundColor: reached ? level.tint : locked.bg }]}>
      <MaterialCommunityIcons name={level.icon} size={size * 0.52} color={reached ? '#fff' : locked.fg} />
      {!reached ? (
        <View style={styles.lock}>
          <Ionicons name="lock-closed" size={size * 0.24} color={locked.fg} />
        </View>
      ) : null}
    </View>
  );
}

/** Where the person stands: the current badge, a bar and what is missing for the next one. */
export function LevelSummary({ earned }: { earned: number | null }) {
  const state = levelFor(earned ?? 0);
  return (
    <View style={styles.summary} accessible accessibilityLabel={`${state.current.name}. ${state.next ? `${state.next.name} için ${state.remaining} EC kaldı` : 'En üst seviye'}`}>
      <LevelBadge level={state.current} reached size={60} />
      <View style={styles.flex}>
        <Text style={styles.summaryName}>{state.current.name}</Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.round(state.progress * 100)}%`, backgroundColor: state.current.tint }]} />
        </View>
        <Text style={styles.summaryNote}>{state.next ? `${state.next.name} için ${formatPoints(state.remaining)} EC kaldı` : 'En üst seviyedesin, tebrikler!'}</Text>
      </View>
    </View>
  );
}

/** All five levels in a row; reached ones are lit. */
export function LevelLadder({ earned }: { earned: number | null }) {
  const state = levelFor(earned ?? 0);
  return (
    <View style={styles.ladder}>
      {LEVELS.map((level, i) => {
        const reached = i <= state.index && earned != null;
        return (
          <View key={level.key} style={styles.item} accessible accessibilityLabel={`${level.name}, ${formatPoints(level.min)} EC, ${reached ? 'kazanıldı' : 'henüz kazanılmadı'}`}>
            <LevelBadge level={level} reached={reached} />
            <Text style={[styles.name, !reached && { color: locked.fg }]} numberOfLines={2}>
              {level.name}
            </Text>
            <Text style={styles.min}>{formatPoints(level.min)} EC</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  flex: { flex: 1 },
  badge: { alignItems: 'center', justifyContent: 'center' },
  lock: { position: 'absolute', right: -2, bottom: -2, width: 20, height: 20, borderRadius: 10, backgroundColor: ds.card, borderWidth: 1, borderColor: ds.cardBorder, alignItems: 'center', justifyContent: 'center' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 0, backgroundColor: glassBg(0.88), borderWidth: 1, borderColor: ds.cardBorder, ...softShadow },
  summaryName: { fontSize: 19, fontWeight: '900', color: ds.ink },
  summaryNote: { fontSize: 12.5, color: ds.sub, fontWeight: '600' },
  track: { height: 8, backgroundColor: ds.track, overflow: 'hidden', marginVertical: 6 },
  fill: { height: '100%' },
  ladder: { flexDirection: 'row', gap: 6 },
  item: { flex: 1, alignItems: 'center', gap: 5 },
  name: { fontSize: 11, fontWeight: '800', color: ds.ink, textAlign: 'center', minHeight: 28 },
  min: { fontSize: 10.5, color: ds.sub, fontWeight: '600' },
}));
