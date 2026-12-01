// Vector illustration of a sunny Aegean bay for the home screen (drawn, not a photo).
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { useSvgId } from './logos';

export function BayArt({ height = 150 }: { height?: number }) {
  const sky = useSvgId('sky');
  const sea = useSvgId('sea');
  return (
    <View style={[styles.wrap, { height }]} accessible accessibilityLabel="Güneşli bir koy illüstrasyonu">
      <Svg width="100%" height="100%" viewBox="0 0 360 150" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#8fd0f2" />
            <Stop offset="1" stopColor="#dff3fb" />
          </LinearGradient>
          <LinearGradient id={sea} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#1e9bd0" />
            <Stop offset="1" stopColor="#36d1c4" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="360" height="150" fill={`url(#${sky})`} />
        <Circle cx="292" cy="34" r="16" fill="#fff4c2" opacity={0.95} />
        {/* far hills */}
        <Path d="M0 78 L40 52 L78 66 L120 40 L170 64 L214 44 L262 62 L304 46 L360 66 L360 92 L0 92 Z" fill="#9cc7b4" opacity={0.75} />
        {/* near hills with pines */}
        <Path d="M0 92 C30 70 60 74 90 86 C120 70 160 72 190 90 L190 100 L0 100 Z" fill="#4f9a5a" />
        <Path d="M220 100 C250 74 300 70 360 84 L360 104 L220 104 Z" fill="#3f8a4c" />
        <G fill="#2f6f3c">
          <Path d="M24 84 l5 -14 l5 14 z" />
          <Path d="M48 80 l6 -16 l6 16 z" />
          <Path d="M300 82 l5 -14 l5 14 z" />
          <Path d="M322 84 l6 -16 l6 16 z" />
          <Path d="M276 86 l5 -12 l5 12 z" />
        </G>
        {/* white houses with terracotta roofs */}
        <G>
          {[
            [70, 88],
            [84, 84],
            [100, 89],
            [118, 86],
            [238, 92],
            [252, 88],
            [266, 92],
          ].map(([x, y], i) => (
            <G key={i}>
              <Rect x={x} y={y} width="10" height="7" fill="#ffffff" />
              <Path d={`M${x - 1} ${y} L${x + 5} ${y - 4} L${x + 11} ${y} Z`} fill="#d0643b" />
            </G>
          ))}
        </G>
        {/* sea */}
        <Path d="M0 98 C60 94 120 100 180 97 C240 94 300 100 360 96 L360 150 L0 150 Z" fill={`url(#${sea})`} />
        <G stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" opacity={0.7}>
          <Path d="M30 118 q8 -3 16 0" fill="none" />
          <Path d="M150 128 q8 -3 16 0" fill="none" />
          <Path d="M260 116 q8 -3 16 0" fill="none" />
          <Path d="M90 138 q8 -3 16 0" fill="none" />
        </G>
        {/* boats */}
        <G>
          <Path d="M196 112 h22 l-4 6 h-14 z" fill="#ffffff" />
          <Path d="M207 111 v-18 l10 16 z" fill="#ffffff" />
          <Path d="M120 122 h16 l-3 4 h-10 z" fill="#ffffff" />
          <Path d="M128 121 v-12 l7 11 z" fill="#f2f2f2" />
          <Path d="M282 126 h14 l-3 4 h-9 z" fill="#e85d3a" />
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', borderRadius: 24, overflow: 'hidden' },
});
