// The sky behind the island: gradient, drifting clouds and, at night, stars.
import { Image } from 'expo-image';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { ART, CLOUD_RATIO } from './art';
import { useSway } from './motion';
import { world } from './theme';

// position and width as shares of the screen
const CLOUDS = [
  { art: 0, x: -0.14, y: 0.17, w: 0.5, ms: 17000, drift: 26 },
  { art: 1, x: 0.7, y: 0.25, w: 0.42, ms: 21000, drift: -30 },
  { art: 2, x: -0.2, y: 0.62, w: 0.72, ms: 25000, drift: 22 },
  { art: 0, x: 0.58, y: 0.7, w: 0.62, ms: 19000, drift: -24 },
  { art: 1, x: 0.24, y: 0.84, w: 0.55, ms: 23000, drift: 28 },
];

const STARS = [[6, 9], [18, 4], [29, 15], [41, 7], [55, 12], [66, 3], [73, 18], [88, 8], [95, 21], [11, 30], [48, 24], [82, 33], [4, 52], [92, 49], [36, 38], [61, 31]];

export function Sky({ width, height, moving }: { width: number; height: number; moving: boolean }) {
  return (
    <View style={[StyleSheet.absoluteFill, styles.passive]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="worldSky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={world.sky[0]} />
            <Stop offset="0.52" stopColor={world.sky[1]} />
            <Stop offset="1" stopColor={world.sky[2]} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#worldSky)" />
        {world.stars ? STARS.map(([x, y], i) => <Circle key={i} cx={`${x}%`} cy={`${y}%`} r={i % 3 === 0 ? 1.6 : 1} fill="#FFFFFF" opacity={0.75} />) : null}
      </Svg>
      {CLOUDS.map((c, i) => (
        <Cloud key={i} spot={c} width={Math.min(width, 900)} screen={{ width, height }} moving={moving} />
      ))}
    </View>
  );
}

function Cloud({ spot, width, screen, moving }: { spot: (typeof CLOUDS)[number]; width: number; screen: { width: number; height: number }; moving: boolean }) {
  const t = useSway(moving, spot.ms);
  const w = width * spot.w;
  return (
    <Animated.View style={{ position: 'absolute', left: screen.width * spot.x, top: screen.height * spot.y, opacity: world.cloud, transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, spot.drift] }) }] }}>
      <Image source={ART.clouds[spot.art]} style={{ width: w, height: w / CLOUD_RATIO[spot.art] }} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({ passive: { pointerEvents: 'none', overflow: 'hidden' } });
