// Everything that floats over the island: title, coins, level, round buttons, the object tray and,
// on wide screens, the sidebar of the design. Texts are deliberately small: the island is the star.
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { type ComponentProps, type ReactNode } from 'react';
import { Pressable, type PressableProps, ScrollView, StyleSheet, Text, View, type ViewStyle, type StyleProp } from 'react-native';

import { ITEM_ART } from './art';
import { Coin } from './Coin';
import { CATALOG, GROUPS, type ItemGroup, type ItemId } from './items';
import type { PlayerLevel } from './model';
import { groupKey, itemKey, useWorldText } from './strings';
import { cardShadow, world } from './theme';
import { themed } from '@/ui/mode';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export const num = (n: number) => n.toLocaleString('en-US');

export function Panel({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return <View style={[styles.panel, style]}>{children}</View>;
}

function Press({ style, ...props }: PressableProps & { style?: StyleProp<ViewStyle> }) {
  return <Pressable accessibilityRole="button" {...props} style={({ pressed }) => [style, pressed && styles.pressed]} />;
}

export function Bar({ value, height = 6 }: { value: number; height?: number }) {
  return (
    <View style={[styles.track, { height, borderRadius: height }]}>
      <View style={{ width: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`, height, borderRadius: height, backgroundColor: world.accent }} />
    </View>
  );
}

export function Title({ subtitle }: { subtitle: string }) {
  const w = useWorldText();
  return (
    <View style={styles.title} pointerEvents="none">
      <Text style={styles.titleText} numberOfLines={1}>
        {w('title')}
      </Text>
      <Text style={styles.subtitle} numberOfLines={1}>
        {subtitle}
      </Text>
    </View>
  );
}

export function CoinPill({ coins, onPress }: { coins: number; onPress: () => void }) {
  const w = useWorldText();
  return (
    <Press accessibilityLabel={w('coinsA11y', { n: coins })} onPress={onPress} style={[styles.panel, styles.coinPill]}>
      <Coin size={24} />
      <View>
        <Text style={styles.coinLabel}>{w('coins')}</Text>
        <Text style={styles.coinValue}>{num(coins)}</Text>
      </View>
    </Press>
  );
}

export function LevelCard({ rank, reward, onPress, style }: { rank: PlayerLevel; reward: number; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  const w = useWorldText();
  const next = `${w('toNext', { xp: num(rank.toNext), next: rank.level + 1 })}${reward ? ` · +${reward} EcoPuan` : ''}`;
  return (
    <Press accessibilityLabel={`${w('level', { n: rank.level })}. ${next}`} onPress={onPress} style={[styles.panel, styles.level, style]}>
      <Ionicons name="star" size={22} color="#FFC53D" />
      <View style={styles.flex}>
        <View style={styles.levelRow}>
          <Text style={styles.levelName}>{w('level', { n: rank.level })}</Text>
          <Text style={styles.small}>
            {num(rank.into)} / {num(rank.span)} XP
          </Text>
        </View>
        <Bar value={rank.progress} />
        <Text style={styles.small} numberOfLines={2}>
          {next}
        </Text>
      </View>
    </Press>
  );
}

export function RoundButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Press accessibilityLabel={label} onPress={onPress} style={[styles.panel, styles.round]}>
      <Ionicons name={icon} size={20} color={world.ink} />
    </Press>
  );
}

export interface TrayProps {
  group: ItemGroup;
  onGroup: (g: ItemGroup) => void;
  picked: ItemId | null;
  prices: Record<ItemId, number>;
  spare: (id: ItemId) => number;
  onPick: (id: ItemId) => void;
  /** buttons shown above the tiles while something is picked */
  actions: ReactNode;
}

export function Tray({ group, onGroup, picked, prices, spare, onPick, actions }: TrayProps) {
  const w = useWorldText();
  return (
    <View style={styles.trayWrap} pointerEvents="box-none">
      {actions}
      <Panel style={styles.tray}>
        <View style={styles.groups}>
          {GROUPS.map((g) => (
            <Press key={g.id} accessibilityRole="tab" accessibilityState={{ selected: group === g.id }} onPress={() => onGroup(g.id)} style={[styles.group, group === g.id && styles.groupOn]}>
              <Text style={[styles.groupText, group === g.id && { color: world.accent }]}>{w(groupKey(g.id))}</Text>
            </Press>
          ))}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tiles}>
          {CATALOG.filter((c) => c.group === group).map((c) => {
            const have = spare(c.id);
            const label = w(itemKey(c.id));
            return (
              <Press
                key={c.id}
                accessibilityLabel={have ? w('inInventory', { item: label, n: have }) : w('tileA11y', { item: label, price: prices[c.id], xp: c.xp })}
                accessibilityState={{ selected: picked === c.id }}
                onPress={() => onPick(c.id)}
                style={[styles.tile, picked === c.id && styles.tileOn]}>
                <Image source={ITEM_ART[c.id].src} style={styles.tileArt} contentFit="contain" />
                <Text style={styles.tileName} numberOfLines={1}>
                  {label}
                </Text>
                {have ? (
                  <Text style={styles.owned}>{w('free', { n: have })}</Text>
                ) : (
                  <>
                    <View style={styles.price}>
                      <Coin size={14} />
                      <Text style={styles.priceText}>{prices[c.id]}</Text>
                    </View>
                    <Text style={styles.xpText}>+{c.xp} XP</Text>
                  </>
                )}
              </Press>
            );
          })}
        </ScrollView>
      </Panel>
    </View>
  );
}

export function ActionButton({ label, icon, coins, primary, onPress, disabled }: { label: string; icon: IconName; coins?: number; primary?: boolean; onPress: () => void; disabled?: boolean }) {
  const color = primary ? world.onAccent : world.ink;
  const w = useWorldText();
  return (
    <Press accessibilityLabel={coins ? w('withCoins', { label, n: coins }) : label} disabled={disabled} onPress={onPress} style={[styles.panel, styles.action, primary && styles.primary, disabled && styles.pressed]}>
      <Ionicons name={icon} size={17} color={color} />
      <Text style={[styles.actionText, { color }]}>{label}</Text>
      {coins ? (
        <View style={styles.actionPrice}>
          <Coin size={16} />
          <Text style={styles.priceText}>{coins}</Text>
        </View>
      ) : null}
    </Press>
  );
}

export interface SideLink {
  label: string;
  icon: IconName;
  onPress: () => void;
  active?: boolean;
}

export function Sidebar({ links }: { links: SideLink[] }) {
  return (
    <View style={styles.sidebar}>
      <View style={styles.brand}>
        <Ionicons name="earth" size={26} color={world.accent} />
        <Text style={styles.brandText}>EarthCare</Text>
      </View>
      {links.map((l) => (
        <Press key={l.label} accessibilityLabel={l.label} accessibilityState={{ selected: l.active }} onPress={l.onPress} style={[styles.link, l.active && styles.linkOn]}>
          <Ionicons name={l.icon} size={19} color={l.active ? world.accent : world.muted} />
          <Text style={[styles.linkText, l.active && { color: world.ink }]}>{l.label}</Text>
        </Press>
      ))}
    </View>
  );
}

export interface Mission {
  key: string;
  icon: IconName;
  label: string;
  done: number;
  goal: number;
  progress: string;
  onPress: () => void;
}

export function Missions({ missions }: { missions: Mission[] }) {
  const w = useWorldText();
  return (
    <View style={styles.list}>
      <Text style={styles.heading}>{w('dailyMissions')}</Text>
      {missions.map((m) => {
        const complete = m.done >= m.goal;
        return (
          <Press key={m.key} accessibilityLabel={`${m.label}: ${m.progress}`} onPress={m.onPress} style={styles.mission}>
            <View style={styles.missionIcon}>
              <Ionicons name={complete ? 'checkmark' : m.icon} size={17} color={world.accent} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.missionText}>{m.label}</Text>
              <Bar value={m.done / m.goal} height={4} />
            </View>
            <Text style={styles.small}>{m.progress}</Text>
          </Press>
        );
      })}
    </View>
  );
}

export function Stats({ stats }: { stats: { icon: IconName; value: string; label: string }[] }) {
  const w = useWorldText();
  return (
    <View style={styles.list}>
      <Text style={styles.heading}>{w('stats')}</Text>
      <View style={styles.stats}>
        {stats.map((s) => (
          <View key={s.label} style={styles.stat}>
            <Ionicons name={s.icon} size={18} color={world.accent} />
            <Text style={styles.statValue}>{s.value}</Text>
            <Text style={styles.statLabel}>{s.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  flex: { flex: 1, gap: 4 },
  panel: { backgroundColor: world.panel, borderWidth: 1, borderColor: world.border, borderRadius: 18, ...cardShadow },
  pressed: { opacity: 0.65 },
  track: { backgroundColor: world.track, overflow: 'hidden', alignSelf: 'stretch' },
  title: { flexShrink: 1 },
  titleText: { color: world.ink, fontSize: 20, fontWeight: '800' },
  subtitle: { color: world.muted, fontSize: 12, fontWeight: '600' },
  coinPill: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 8, paddingRight: 14, paddingVertical: 5, borderRadius: 24 },
  coinLabel: { color: world.muted, fontSize: 9, fontWeight: '700' },
  coinValue: { color: world.ink, fontSize: 15, fontWeight: '800', lineHeight: 18 },
  level: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 8 },
  levelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  levelName: { color: world.ink, fontSize: 14, fontWeight: '800' },
  small: { color: world.muted, fontSize: 11, fontWeight: '600' },
  round: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  trayWrap: { alignItems: 'center', gap: 8, width: '100%' },
  tray: { width: '100%', maxWidth: 640, paddingTop: 7, paddingBottom: 8, gap: 7, borderRadius: 22 },
  groups: { flexDirection: 'row', gap: 6, paddingHorizontal: 9 },
  group: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 14, borderWidth: 1, borderColor: 'transparent' },
  groupOn: { backgroundColor: world.accentSoft, borderColor: world.accent },
  groupText: { color: world.muted, fontSize: 12, fontWeight: '700' },
  tiles: { gap: 7, paddingHorizontal: 9 },
  tile: { width: 74, paddingVertical: 6, borderRadius: 14, backgroundColor: world.tile, alignItems: 'center', gap: 2, borderWidth: 1.5, borderColor: 'transparent' },
  tileOn: { borderColor: world.accent, backgroundColor: world.accentSoft },
  tileArt: { width: 48, height: 42 },
  tileName: { color: world.ink, fontSize: 11, fontWeight: '700', maxWidth: 70 },
  price: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  priceText: { color: world.ink, fontSize: 12, fontWeight: '800' },
  xpText: { color: world.accent, fontSize: 10, fontWeight: '800' },
  owned: { color: world.accent, fontSize: 11, fontWeight: '800', lineHeight: 15 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 15, minHeight: 40, borderRadius: 20 },
  primary: { backgroundColor: world.accent, borderColor: world.accent },
  actionText: { fontSize: 13, fontWeight: '800' },
  actionPrice: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: world.sheet, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 10 },
  sidebar: { width: 188, paddingHorizontal: 12, paddingTop: 20, gap: 4, backgroundColor: world.panel, borderRightWidth: 1, borderRightColor: world.border },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, marginBottom: 18 },
  brandText: { color: world.ink, fontSize: 17, fontWeight: '800' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 12, minHeight: 42, borderRadius: 14, borderWidth: 1, borderColor: 'transparent' },
  linkOn: { backgroundColor: world.accentSoft, borderColor: world.accent },
  linkText: { color: world.muted, fontSize: 14, fontWeight: '700' },
  list: { gap: 9 },
  heading: { color: world.ink, fontSize: 14, fontWeight: '800' },
  mission: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 40 },
  missionIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: world.accentSoft, alignItems: 'center', justifyContent: 'center' },
  missionText: { color: world.ink, fontSize: 12, fontWeight: '700' },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 8, borderRadius: 14, backgroundColor: world.tile },
  statValue: { color: world.ink, fontSize: 15, fontWeight: '800' },
  statLabel: { color: world.muted, fontSize: 10, fontWeight: '600', textAlign: 'center' },
}));
