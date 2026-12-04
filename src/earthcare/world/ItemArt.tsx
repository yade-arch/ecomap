// Illustrated tiles for the World Coins shop. Hand-drawn SVG scenes (crisp at any size): detailed
// art for the sea rocks and the dolphin family, and a soft scene backdrop + icon for the others.
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { CATALOG_BY_ID, type ItemId } from './items';

const BACKDROP: Record<string, [string, string]> = {
  sea: ['#BFEAF7', '#3FA9D6'],
  coast: ['#DDF3E4', '#8FCB9B'],
  decor: ['#FFE9D2', '#F6B78C'],
};

function useIds() {
  const base = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (name: string) => `${name}${base}`;
}

/** Sky, sun, layered turquoise sea with sun rays under the surface and sparkles. */
function Sea({ id, horizon = 50 }: { id: (n: string) => string; horizon?: number }) {
  return (
    <>
      <Defs>
        <LinearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#7CCBF2" />
          <Stop offset="0.7" stopColor="#CDEEFB" />
          <Stop offset="1" stopColor="#F2FBFF" />
        </LinearGradient>
        <LinearGradient id={id('sea')} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#4FE0D8" />
          <Stop offset="0.35" stopColor="#1FB3C8" />
          <Stop offset="0.75" stopColor="#0C7FB0" />
          <Stop offset="1" stopColor="#074F80" />
        </LinearGradient>
        <RadialGradient id={id('sun')} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FFFDF0" stopOpacity={1} />
          <Stop offset="0.35" stopColor="#FFF3B8" stopOpacity={0.8} />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id={id('ray')} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFF6C8" stopOpacity={0.55} />
          <Stop offset="1" stopColor="#FFF6C8" stopOpacity={0} />
        </LinearGradient>
        <RadialGradient id={id('glow')} cx="50%" cy="50%" r="70%">
          <Stop offset="0.72" stopColor="#FFFFFF" stopOpacity={0} />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.55} />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100" height="100" fill={`url(#${id('sky')})`} />
      <Circle cx="80" cy="16" r="20" fill={`url(#${id('sun')})`} />
      <Circle cx="80" cy="16" r="6" fill="#FFFBE6" />
      <Rect x="0" y={horizon} width="100" height={100 - horizon} fill={`url(#${id('sea')})`} />
      {/* sun rays through the water */}
      <G opacity={0.9}>
        <Path d={`M62 ${horizon} L 70 ${horizon} L 58 100 L 44 100 Z`} fill={`url(#${id('ray')})`} />
        <Path d={`M76 ${horizon} L 81 ${horizon} L 78 100 L 68 100 Z`} fill={`url(#${id('ray')})`} />
        <Path d={`M88 ${horizon} L 92 ${horizon} L 96 100 L 88 100 Z`} fill={`url(#${id('ray')})`} />
      </G>
      {/* surface highlights */}
      <Path
        d={`M0 ${horizon + 1} Q 8 ${horizon - 1.5} 16 ${horizon + 1} T 32 ${horizon + 1} T 48 ${horizon + 1} T 64 ${horizon + 1} T 80 ${horizon + 1} T 100 ${horizon + 1} L 100 ${horizon + 3} L 0 ${horizon + 3} Z`}
        fill="#FFFFFF"
        opacity={0.45}
      />
      <G fill="#FFFFFF" opacity={0.85}>
        <Rect x="70" y={horizon + 6} width="7" height="0.9" />
        <Rect x="82" y={horizon + 9} width="5" height="0.8" />
        <Rect x="60" y={horizon + 11} width="4" height="0.7" />
      </G>
    </>
  );
}

/** Soft inner glow around the tile edge (drawn last). */
function Glow({ id }: { id: (n: string) => string }) {
  return <Rect x="0" y="0" width="100" height="100" fill={`url(#${id('glow')})`} />;
}

function Fish({ x, y, s, c, flip = false }: { x: number; y: number; s: number; c: string; flip?: boolean }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <Path d="M-5 0 C -3 -3.4 3 -3.4 5 0 C 3 3.4 -3 3.4 -5 0 Z" fill={c} />
      <Path d="M-5 0 L -8.5 -3 L -8 0 L -8.5 3 Z" fill={c} />
      <Path d="M-1 -2.6 L 1.5 -4.2 L 2 -2.4 Z" fill={c} opacity={0.8} />
      <Rect x="-1.5" y="-2.6" width="1.1" height="5.2" fill="#FFFFFF" opacity={0.55} />
      <Circle cx="3" cy="-0.6" r="0.75" fill="#10202C" />
      <Circle cx="3.2" cy="-0.8" r="0.25" fill="#FFFFFF" />
    </G>
  );
}

function Rocks() {
  const id = useIds();
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100">
      <Sea id={id} horizon={56} />
      <Defs>
        <LinearGradient id={id('rock')} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#D8CFC2" />
          <Stop offset="0.45" stopColor="#9A8E80" />
          <Stop offset="1" stopColor="#4A423A" />
        </LinearGradient>
        <LinearGradient id={id('rockB')} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#B8AE9F" />
          <Stop offset="1" stopColor="#3A332D" />
        </LinearGradient>
        <LinearGradient id={id('under')} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#5E7F7A" stopOpacity={0.9} />
          <Stop offset="1" stopColor="#1F4E5A" stopOpacity={0.2} />
        </LinearGradient>
        <RadialGradient id={id('coral')} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FFD1E8" />
          <Stop offset="0.5" stopColor="#FF6FA8" />
          <Stop offset="1" stopColor="#FF6FA8" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      {/* the rocks continue under water */}
      <Path d="M14 56 L 64 56 L 70 84 L 8 84 Z" fill={`url(#${id('under')})`} />
      {/* back stack */}
      <Path d="M60 57 L 63 38 L 68 30 L 73 37 L 78 32 L 83 43 L 86 50 L 89 57 Z" fill={`url(#${id('rockB')})`} />
      <Path d="M68 30 L 73 37 L 70 46 L 66 40 Z" fill="#E2DACF" opacity={0.5} />
      {/* main jagged stack */}
      <Path d="M14 58 L 19 46 L 22 36 L 28 26 L 33 17 L 38 24 L 42 20 L 47 30 L 51 37 L 55 47 L 60 58 Z" fill={`url(#${id('rock')})`} />
      <Path d="M28 26 L 33 17 L 35 32 L 30 42 L 25 38 Z" fill="#F1EBE2" opacity={0.55} />
      <Path d="M42 20 L 47 30 L 44 38 L 40 30 Z" fill="#F1EBE2" opacity={0.4} />
      <Path d="M51 37 L 55 47 L 50 50 Z" fill="#2E2823" opacity={0.35} />
      <Path d="M33 33 L 37 44 M 41 28 L 45 41 M 24 46 L 28 54 M 48 44 L 51 52" stroke="#2F2924" strokeWidth={0.7} opacity={0.55} />
      {/* moss */}
      <Path d="M30 21 Q 33 15 37 22 Q 34 19 30 23 Z" fill="#79C25A" />
      <Path d="M40 23 Q 43 18 46 25 Q 43 22 40 25 Z" fill="#8FD068" />
      <Path d="M16 52 Q 20 47 24 52 Q 20 50 16 54 Z" fill="#6DB64E" />
      <Path d="M70 33 Q 73 28 76 34 Q 73 32 70 35 Z" fill="#79C25A" />
      {/* splash and foam where the waves hit */}
      <Path d="M10 58 Q 16 53 22 58 Q 30 54 38 58 Q 46 54 54 58 Q 58 55 63 58 L 63 60 L 10 60 Z" fill="#FFFFFF" opacity={0.85} />
      <Path d="M58 57.5 Q 66 54.5 74 57.5 Q 82 55 90 57.5 L 90 59 L 58 59 Z" fill="#FFFFFF" opacity={0.75} />
      <G fill="#FFFFFF">
        <Circle cx="12" cy="52" r="1.3" opacity={0.9} />
        <Circle cx="9" cy="48" r="0.8" opacity={0.8} />
        <Circle cx="62" cy="52" r="1.1" opacity={0.9} />
        <Circle cx="65" cy="49" r="0.7" opacity={0.8} />
      </G>
      {/* glowing coral, starfish, seagrass */}
      <Circle cx="24" cy="86" r="9" fill={`url(#${id('coral')})`} opacity={0.8} />
      <G stroke="#FF5C97" strokeWidth={1.6} strokeLinecap="round" fill="none">
        <Path d="M24 96 L 24 86 M 24 90 L 20 84 M 24 89 L 28 83 M 20 84 L 18 80 M 28 83 L 30 79" />
      </G>
      <G fill="#FFC2DA">
        <Circle cx="18" cy="80" r="1.1" />
        <Circle cx="30" cy="79" r="1.1" />
        <Circle cx="24" cy="85" r="1" />
      </G>
      <Path d="M52 92 l 2.2 -4.6 l 2.2 4.6 l 5 0.6 l -3.8 3.3 l 1.2 5 l -4.6 -2.6 l -4.6 2.6 l 1.2 -5 l -3.8 -3.3 Z" fill="#FF8A3D" />
      <G fill="#FFD3A8">
        <Circle cx="54.2" cy="93" r="0.6" />
        <Circle cx="56" cy="95" r="0.5" />
        <Circle cx="52.4" cy="95" r="0.5" />
      </G>
      <Path d="M6 100 Q 9 86 5 76 M 10 100 Q 13 88 11 80 M 90 100 Q 87 90 91 82" stroke="#36B37E" strokeWidth={1.8} fill="none" strokeLinecap="round" />
      {/* small fish */}
      <Fish x={40} y={72} s={0.9} c="#FFC83D" />
      <Fish x={70} y={78} s={0.75} c="#FF6B6B" flip />
      <Fish x={80} y={68} s={0.6} c="#4DD0E1" flip />
      <G fill="#FFFFFF" opacity={0.7}>
        <Circle cx="44" cy="66" r="0.9" />
        <Circle cx="46" cy="62" r="0.6" />
      </G>
      <Glow id={id} />
    </Svg>
  );
}

function Dolphin({ x, y, s, r }: { x: number; y: number; s: number; r: number }) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      {/* body with countershading */}
      <Path d="M-17 3 C -11 -7 5 -10 15 -4.5 C 18 -3 20.5 -0.5 21.5 1.5 L 25 2.6 C 23 3.8 20 3.8 18 3.6 C 9 9.5 -7 9.5 -17 3 Z" fill="#3E7DB3" />
      <Path d="M-16 3.6 C -9 4.4 2 4.2 12 2.4 C 15 2 18 2.6 18 3.6 C 9 9.2 -6 9.2 -16 3.6 Z" fill="#E6F3FA" />
      <Path d="M-8 -5.5 C 2 -9 10 -7.5 15.5 -3.8" stroke="#8EC4E8" strokeWidth={1.2} fill="none" opacity={0.8} />
      {/* fins and flukes */}
      <Path d="M-1 -7.6 C 0 -13.5 5 -15 7 -14 C 4.5 -12 4.5 -9.5 5 -7.2 Z" fill="#2F6A9C" />
      <Path d="M4 5 C 3 9.5 -0.5 11.5 -3 11.5 C -1.6 9.2 -0.6 7.2 0.4 5.4 Z" fill="#2F6A9C" />
      <Path d="M-17 3 C -21 0 -24.5 -3 -27.5 -3 C -25.5 0.5 -25.5 4.5 -27 8 C -23.5 7 -20.5 5 -17 3 Z" fill="#2F6A9C" />
      {/* friendly face: eye with highlight and a smile */}
      <Circle cx="13" cy="-1" r="1.3" fill="#0B2235" />
      <Circle cx="13.4" cy="-1.4" r="0.45" fill="#FFFFFF" />
      <Path d="M17.5 2.6 Q 20 4.2 23.5 3" stroke="#1E4E78" strokeWidth={0.7} fill="none" strokeLinecap="round" />
      <Circle cx="15.6" cy="1.2" r="1" fill="#FF9EB1" opacity={0.45} />
    </G>
  );
}

function Dolphins() {
  const id = useIds();
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100">
      <Sea id={id} horizon={64} />
      <Defs>
        <LinearGradient id={id('wave')} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#3BC7E0" />
          <Stop offset="1" stopColor="#0A5F96" />
        </LinearGradient>
      </Defs>
      {/* arcs of spray following each leap */}
      <G stroke="#FFFFFF" strokeWidth={1.1} fill="none" strokeLinecap="round" opacity={0.75} strokeDasharray="1.5 2.5">
        <Path d="M10 66 Q 18 34 34 40" />
        <Path d="M38 64 Q 48 18 66 26" />
        <Path d="M66 66 Q 76 40 90 48" />
      </G>
      <Dolphin x={26} y={44} s={0.82} r={-30} />
      <Dolphin x={56} y={30} s={0.95} r={-12} />
      <Dolphin x={80} y={50} s={0.72} r={22} />
      {/* droplets frozen mid-air */}
      <G fill="#FFFFFF">
        <Circle cx="14" cy="56" r="1.4" opacity={0.95} />
        <Circle cx="19" cy="51" r="0.9" opacity={0.9} />
        <Circle cx="42" cy="54" r="1.2" opacity={0.95} />
        <Circle cx="46" cy="48" r="0.8" opacity={0.85} />
        <Circle cx="72" cy="58" r="1.1" opacity={0.9} />
        <Circle cx="88" cy="56" r="0.9" opacity={0.85} />
        <Circle cx="35" cy="60" r="0.7" opacity={0.8} />
      </G>
      {/* splash rings where they leave / enter the water */}
      <G fill="#FFFFFF" opacity={0.9}>
        <Path d="M6 66 Q 12 60 18 66 Q 24 61 28 66 Z" />
        <Path d="M36 65 Q 42 58 48 65 Q 52 60 56 65 Z" />
        <Path d="M64 66 Q 70 60 76 66 Q 80 62 84 66 Z" />
      </G>
      {/* deep blue waves in front */}
      <Path d="M0 74 Q 10 68 20 74 T 40 74 T 60 74 T 80 74 T 100 74 L 100 100 L 0 100 Z" fill={`url(#${id('wave')})`} />
      <Path d="M0 74 Q 10 68 20 74 T 40 74 T 60 74 T 80 74 T 100 74" stroke="#BDF3FF" strokeWidth={1.2} fill="none" opacity={0.85} />
      <Path d="M0 86 Q 12 81 24 86 T 48 86 T 72 86 T 100 86" stroke="#7FD8EE" strokeWidth={0.9} fill="none" opacity={0.6} />
      {/* sparkling reflections */}
      <G fill="#FFFFFF">
        <Path d="M30 80 l 1.1 -3.2 l 1.1 3.2 l 3.2 1.1 l -3.2 1.1 l -1.1 3.2 l -1.1 -3.2 l -3.2 -1.1 Z" opacity={0.95} />
        <Path d="M70 90 l 0.8 -2.2 l 0.8 2.2 l 2.2 0.8 l -2.2 0.8 l -0.8 2.2 l -0.8 -2.2 l -2.2 -0.8 Z" opacity={0.85} />
        <Path d="M12 92 l 0.6 -1.8 l 0.6 1.8 l 1.8 0.6 l -1.8 0.6 l -0.6 1.8 l -0.6 -1.8 l -1.8 -0.6 Z" opacity={0.75} />
        <Rect x="50" y="78" width="6" height="0.8" opacity={0.7} />
        <Rect x="84" y="80" width="5" height="0.7" opacity={0.6} />
      </G>
      <Glow id={id} />
    </Svg>
  );
}

/** Sky tiles: sunset (violet clouds, sun on the horizon) and golden morning (sun glare, glittering path). */
export function SkyArt({ sunset, wide = false }: { sunset: boolean; wide?: boolean }) {
  const id = useIds();
  const sky = sunset ? ['#3B2D6B', '#B5497A', '#F08A4B', '#FFC36B'] : ['#F6D27A', '#FBE3A0', '#FFF1C9', '#F7D58A'];
  const sea = sunset ? ['#3A3A6E', '#1E2148'] : ['#C9A65A', '#7E6A3E'];
  const sunY = sunset ? 66 : 34;
  return (
    <Svg width="100%" height="100%" viewBox={wide ? '0 30 100 52' : '0 0 100 100'} preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id={id('s')} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={sky[0]} />
          <Stop offset="0.45" stopColor={sky[1]} />
          <Stop offset="0.75" stopColor={sky[2]} />
          <Stop offset="1" stopColor={sky[3]} />
        </LinearGradient>
        <LinearGradient id={id('w')} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={sea[0]} />
          <Stop offset="1" stopColor={sea[1]} />
        </LinearGradient>
        <RadialGradient id={id('g')} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={1} />
          <Stop offset="0.3" stopColor="#FFF4C2" stopOpacity={0.9} />
          <Stop offset="1" stopColor="#FFE08A" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100" height="70" fill={`url(#${id('s')})`} />
      {sunset ? (
        <G opacity={0.85}>
          <Path d="M-5 22 Q 20 14 45 22 T 105 18 L 105 28 Q 70 34 40 28 T -5 30 Z" fill="#5A3C7E" />
          <Path d="M10 40 Q 35 34 60 40 T 110 38 L 110 44 Q 75 48 45 44 T 10 46 Z" fill="#C25A7A" />
          <Path d="M-5 52 Q 25 48 50 54 L 50 57 Q 25 54 -5 58 Z" fill="#E9835E" />
        </G>
      ) : (
        <Path d="M0 64 Q 20 58 40 62 Q 60 57 80 61 Q 92 59 100 62 L 100 70 L 0 70 Z" fill="#D9B46A" opacity={0.6} />
      )}
      <Circle cx="58" cy={sunY} r={sunset ? 22 : 30} fill={`url(#${id('g')})`} />
      <Circle cx="58" cy={sunY} r={sunset ? 4.5 : 7} fill="#FFFBEA" />
      <Rect x="0" y="70" width="100" height="30" fill={`url(#${id('w')})`} />
      <G fill="#FFF3C4">
        <Rect x="53" y="72" width="10" height="1.4" opacity={0.95} />
        <Rect x="50" y="76" width="16" height="1.2" opacity={0.8} />
        <Rect x="54" y="80" width="8" height="1.1" opacity={0.75} />
        <Rect x="48" y="85" width="20" height="1" opacity={0.6} />
        <Rect x="52" y="91" width="12" height="1" opacity={0.5} />
      </G>
    </Svg>
  );
}

/** Square illustrated tile for a catalogue item. */
export function ItemArt({ id, size }: { id: ItemId; size: number }) {
  const meta = CATALOG_BY_ID[id];
  const ids = useIds();
  if (id === 'sky_sunset' || id === 'sky_morning') {
    return (
      <View style={{ width: size, height: size }}>
        <SkyArt sunset={id === 'sky_sunset'} />
      </View>
    );
  }
  if (id === 'rock_formation' || id === 'dolphins') {
    return <View style={{ width: size, height: size }}>{id === 'rock_formation' ? <Rocks /> : <Dolphins />}</View>;
  }
  const [top, bottom] = BACKDROP[meta.category] ?? BACKDROP.sea;
  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={ids('bd')} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={top} />
            <Stop offset="1" stopColor={bottom} />
          </LinearGradient>
          <RadialGradient id={ids('glow')} cx="50%" cy="45%" r="45%">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.85} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill={`url(#${ids('bd')})`} />
        <Circle cx="50" cy="46" r="40" fill={`url(#${ids('glow')})`} />
        <Path d="M0 82 Q 25 76 50 82 T 100 82 L 100 100 L 0 100 Z" fill="#FFFFFF" opacity={0.25} />
      </Svg>
      <MaterialCommunityIcons name={meta.icon as keyof typeof MaterialCommunityIcons.glyphMap} size={size * 0.48} color={meta.tint} />
    </View>
  );
}

/** Glossy gold coin with "WC" (World Coins). */
export function GoldCoin({ size }: { size: number }) {
  const ids = useIds();
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Defs>
        <RadialGradient id={ids('c')} cx="35%" cy="30%" r="75%">
          <Stop offset="0" stopColor="#FFF6C2" />
          <Stop offset="0.4" stopColor="#FFD233" />
          <Stop offset="1" stopColor="#D98E00" />
        </RadialGradient>
      </Defs>
      <Circle cx="20" cy="21.5" r="18" fill="#A86A00" />
      <Circle cx="20" cy="20" r="18" fill={`url(#${ids('c')})`} />
      <Circle cx="20" cy="20" r="13.5" fill="none" stroke="#FFF1A8" strokeWidth={1.4} opacity={0.9} />
      <Ellipse cx="14" cy="11" rx="6" ry="3" fill="#FFFFFF" opacity={0.55} transform="rotate(-30 14 11)" />
    </Svg>
  );
}

/** Metallic gold plate filling its parent (behind the World Coins price). */
export function GoldPlate() {
  const ids = useIds();
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 100 100" pointerEvents="none">
      <Defs>
        <LinearGradient id={ids('g')} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFF4BF" />
          <Stop offset="0.38" stopColor="#FFD54A" />
          <Stop offset="0.62" stopColor="#F2B01E" />
          <Stop offset="1" stopColor="#C98400" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100" height="100" fill={`url(#${ids('g')})`} />
      <Rect x="0" y="6" width="100" height="16" fill="#FFFFFF" opacity={0.35} />
      <Rect x="0" y="92" width="100" height="8" fill="#9C6400" opacity={0.35} />
    </Svg>
  );
}
