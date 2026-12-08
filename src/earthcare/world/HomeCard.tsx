// The big My World card of the home screen: the user's island under its sky, one tap to enter.
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { ART, CLOUD_RATIO } from './art';
import { ISLAND_SIZE } from './garden';
import { playerLevel, stageIndex, STAGES } from './model';
import { useWorldText, type WorldKey } from './strings';
import { cardShadow, world } from './theme';

export function HomeCard({ title, contributions, itemXp = 0, onPress }: { title: string; contributions: number; itemXp?: number; onPress: () => void }) {
  const rank = playerLevel(contributions, itemXp);
  const w = useWorldText();
  const stage = w(STAGES[stageIndex(rank.level)].key as WorldKey);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}: ${w('level', { n: rank.level })}`} onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="homeWorldSky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={world.sky[0]} />
            <Stop offset="0.55" stopColor={world.sky[1]} />
            <Stop offset="1" stopColor={world.sky[2]} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#homeWorldSky)" />
      </Svg>
      <Image source={ART.clouds[0]} style={[styles.cloudLeft, { opacity: world.cloud, aspectRatio: CLOUD_RATIO[0] }]} />
      <Image source={ART.clouds[1]} style={[styles.cloudRight, { opacity: world.cloud, aspectRatio: CLOUD_RATIO[1] }]} />
      <View style={styles.islandRow}>
        <Image source={ART.island} style={styles.island} contentFit="contain" />
      </View>
      <View style={styles.footer}>
        <View style={styles.flex}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.sub} numberOfLines={1}>
            {w('level', { n: rank.level })} · {stage}
          </Text>
        </View>
        <View style={styles.enter}>
          <Text style={styles.enterText}>{w('goToIsland')}</Text>
          <Ionicons name="arrow-forward" size={16} color={world.onAccent} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { height: 290, borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: world.border, justifyContent: 'flex-end', ...cardShadow },
  pressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
  cloudLeft: { position: 'absolute', left: -36, top: 24, width: 170 },
  cloudRight: { position: 'absolute', right: -30, top: 70, width: 140 },
  islandRow: { position: 'absolute', left: 8, right: 8, top: 6, bottom: 64, alignItems: 'center', justifyContent: 'center' },
  island: { width: '100%', maxWidth: 420, aspectRatio: ISLAND_SIZE.width / ISLAND_SIZE.height, maxHeight: '100%' },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 10, margin: 10, paddingVertical: 9, paddingLeft: 14, paddingRight: 9, borderRadius: 18, backgroundColor: world.panel },
  flex: { flex: 1 },
  title: { color: world.ink, fontSize: 19, fontWeight: '900' },
  sub: { color: world.muted, fontSize: 12.5, fontWeight: '600' },
  enter: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 13, minHeight: 36, borderRadius: 18, backgroundColor: world.accent },
  enterText: { color: world.onAccent, fontSize: 13, fontWeight: '800' },
});
