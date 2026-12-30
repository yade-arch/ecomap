// EARTHCARE v2 design language:
// airy mint-to-sky page background, white rounded cards with soft shadows, green gradient pill
// buttons, a percentage ring and a step indicator. Gradients are drawn with react-native-svg so
// they look the same on web and on phones.
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { type ComponentProps, type ReactNode, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { glassBg, isDark, paper, themed } from '@/ui/mode';

import { useSvgId } from './logos';

type IonName = ComponentProps<typeof Ionicons>['name'];

export const ds = themed(() => (isDark
  ? {
      bgTop: '#0E1A16',
      bgMid: '#0E1A16',
      bgBottom: '#0E1A16',
      card: '#16231E',
      cardBorder: '#26372F',
      gradFrom: '#34C76F',
      gradTo: '#0B8F5A',
      ink: '#E7F2EC',
      sub: '#9DB3A9',
      track: '#24352D',
    }
  : {
      bgTop: '#E6F4F1',
      bgMid: '#E6F4F1',
      bgBottom: '#E6F4F1',
      card: '#FFFFFF',
      cardBorder: '#E3F0EA',
      gradFrom: '#34C76F',
      gradTo: '#0B8F5A',
      ink: '#123326',
      sub: '#557067',
      track: '#E2EEE8',
    }));

export const softShadow: ViewStyle = Platform.select<ViewStyle>({
  web: { boxShadow: '0 6px 18px rgba(15, 80, 55, 0.10)' } as ViewStyle,
  default: { shadowColor: '#0f5037', shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
})!;

/** Full-screen background (reference board): sky, a few clouds and soft green hills at the bottom. */
export function SoftBackground() {
  return <View style={[StyleSheet.absoluteFill, { backgroundColor: ds.bgMid }]} pointerEvents="none" />;
}

/** Sky with soft clouds and a glowing halo where the island floats ("Dünyam"). */
export function SkyBackground() {
  return <View style={[StyleSheet.absoluteFill, { backgroundColor: ds.bgMid }]} pointerEvents="none" />;
}

const AVATAR_COLORS = ['#159B65', '#1E88B8', '#E8833A', '#7C5CC4', '#C2185B', '#0B7A75'];

/** Round avatar: the photo when there is one, otherwise initials on a colour from the name. */
export function Avatar({ name, size = 44, uri }: { name: string; size?: number; uri?: string | null }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (uri && failed !== uri) {
    return <Image source={{ uri }} onError={() => setFailed(uri)} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#E3EAE7' }} contentFit="cover" />;
  }
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toLocaleUpperCase('tr-TR') ?? '')
    .join('');
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: AVATAR_COLORS[h % AVATAR_COLORS.length], alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontWeight: '800', fontSize: size * 0.38 }}>{initials || '?'}</Text>
    </View>
  );
}

/** Title row for a tab page (icon + title), below the safe area. */
export function PageTitle({ icon, title, top }: { icon: IonName; title: string; top: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: top + 10, paddingHorizontal: 18, paddingBottom: 8 }}>
      <Ionicons name={icon} size={24} color={ds.gradTo} />
      <Text style={{ fontSize: 24, fontWeight: '900', color: '#0B4A5C' }} accessibilityRole="header">
        {title}
      </Text>
    </View>
  );
}

/** White rounded card. */
export function SoftCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

function Gradient({ radius }: { radius: number }) {
  const id = useSvgId('grad');
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={ds.gradFrom} />
          <Stop offset="1" stopColor={ds.gradTo} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100" height="100" rx={radius} fill={`url(#${id})`} />
    </Svg>
  );
}

/** Green gradient pill button: icon, label, chevron. */
export function GradientButton({
  label,
  icon,
  onPress,
  loading,
  disabled,
  chevron = true,
  style,
  height = 58,
}: {
  label: string;
  icon?: IonName;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  chevron?: boolean;
  style?: StyleProp<ViewStyle>;
  height?: number;
}) {
  const inactive = !!(disabled || loading);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: !!loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [styles.gradBtn, softShadow, { height, borderRadius: 0}, inactive && { opacity: 0.55 }, pressed && { transform: [{ scale: 0.985 }] }, style]}>
      <View style={[StyleSheet.absoluteFill, { borderRadius: 0, overflow: 'hidden' }]}>
        <Gradient radius={0} />
      </View>
      {loading ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <>
          {icon ? (
            <View style={styles.gradIcon}>
              <Ionicons name={icon} size={20} color="#fff" />
            </View>
          ) : null}
          <Text style={styles.gradLabel} numberOfLines={1}>
            {label}
          </Text>
          {chevron ? <Ionicons name="chevron-forward" size={20} color="#fff" style={styles.gradChevron} /> : null}
        </>
      )}
    </Pressable>
  );
}

/** Active tab icon: white glyph in a green gradient circle. */
export function TabGlyph({ name, focused, size = 24 }: { name: IonName; focused: boolean; size?: number }) {
  if (!focused) return <Ionicons name={name} size={size} color="#6B7F77" />;
  return (
    <View style={[styles.tabActive, softShadow]}>
      <View style={[StyleSheet.absoluteFill, { borderRadius: 0, overflow: 'hidden' }]}>
        <Gradient radius={0} />
      </View>
      <Ionicons name={name} size={size} color="#fff" />
    </View>
  );
}

/** Percentage ring (0..1) with the value in the middle. */
export function RingProgress({ progress, size = 64, stroke = 7, label, labelColor = ds.ink }: { progress: number; size?: number; stroke?: number; label?: string; labelColor?: string }) {
  const id = useSvgId('ring');
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessible accessibilityLabel={`%${Math.round(p * 100)}`}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={ds.gradFrom} />
            <Stop offset="1" stopColor={ds.gradTo} />
          </LinearGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={ds.track} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={`url(#${id})`}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c}`}
          strokeDashoffset={c * (1 - p)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <Text style={[styles.ringLabel, { color: labelColor, fontSize: size * 0.24 }]}>{label ?? `%${Math.round(p * 100)}`}</Text>
    </View>
  );
}

/** 1 — 2 — 3 — 4 step indicator (done = check, current = filled, next = outline). */
export function Steps({ count, current, labels, light = false }: { count: number; current: number; labels?: string[]; light?: boolean }) {
  return (
    <View style={styles.steps} accessible accessibilityLabel={`Adım ${current} / ${count}`}>
      {Array.from({ length: count }, (_, i) => {
        const n = i + 1;
        const done = n < current;
        const now = n === current;
        return (
          <View key={n} style={styles.stepCol}>
            <View style={styles.stepRow}>
              {i > 0 ? <View style={[styles.stepLine, (done || now) && styles.stepLineOn, light && !(done || now) && { backgroundColor: glassBg(0.35) }]} /> : <View style={styles.stepPad} />}
              <View style={[styles.stepDot, done && styles.stepDone, now && styles.stepNow, !done && !now && (light ? styles.stepNextLight : styles.stepNext)]}>
                {done ? (
                  <Ionicons name="checkmark" size={16} color="#fff" />
                ) : (
                  <Text style={[styles.stepNum, (now || done) && { color: '#fff' }, light && !now && { color: '#fff' }]}>{n}</Text>
                )}
              </View>
              {i < count - 1 ? <View style={[styles.stepLine, done && styles.stepLineOn, light && !done && { backgroundColor: glassBg(0.35) }]} /> : <View style={styles.stepPad} />}
            </View>
            {labels?.[i] ? <Text style={[styles.stepLabel, now && styles.stepLabelNow, light && { color: '#fff' }]}>{labels[i]}</Text> : null}
          </View>
        );
      })}
    </View>
  );
}

/** Round icon tile used on cards (soft tinted background). */
export function IconTile({ children, bg, size = 52 }: { children: ReactNode; bg: string; size?: number }) {
  // dark mode: the pastel tile becomes a faint tint of the same colour
  return <View style={[styles.tile, { width: size, height: size, borderRadius: 0, backgroundColor: isDark ? `${bg}26` : bg }]}>{children}</View>;
}

const styles = themed(() => StyleSheet.create({
  card: { backgroundColor: ds.card, borderRadius: 0, borderWidth: 1, borderColor: ds.cardBorder, padding: 16, ...softShadow },
  gradBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, gap: 12, overflow: 'visible' },
  gradIcon: { width: 34, height: 34, borderRadius: 0, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.75)', alignItems: 'center', justifyContent: 'center' },
  gradLabel: { color: '#fff', fontWeight: '800', fontSize: 17, flexShrink: 1 },
  gradChevron: { position: 'absolute', right: 18 },
  tabActive: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  ringLabel: { fontWeight: '800' },
  steps: { flexDirection: 'row', alignItems: 'flex-start' },
  stepCol: { flex: 1, alignItems: 'center', gap: 6 },
  stepRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  stepPad: { flex: 1 },
  stepLine: { flex: 1, height: 3, borderRadius: 0, backgroundColor: ds.track },
  stepLineOn: { backgroundColor: ds.gradFrom },
  stepDot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  stepDone: { backgroundColor: ds.gradFrom },
  stepNow: { backgroundColor: ds.gradTo, borderWidth: 3, borderColor: '#BFF0D2' },
  stepNext: { backgroundColor: paper, borderWidth: 2, borderColor: '#C9DED5' },
  stepNextLight: { backgroundColor: glassBg(0.15), borderWidth: 2, borderColor: 'rgba(255,255,255,0.55)' },
  stepNum: { fontWeight: '800', color: '#7C948B', fontSize: 14 },
  stepLabel: { fontSize: 12, fontWeight: '600', color: ds.sub },
  stepLabelNow: { color: ds.gradTo, fontWeight: '800' },
  tile: { alignItems: 'center', justifyContent: 'center' },
}));

