// The floating island and everything standing on it. Drag the sky to look around, tap the lawn to
// move the object you are placing, drag an object to put it somewhere else.
import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { Animated, type GestureResponderEvent, StyleSheet, View, type ViewInstance } from 'react-native';
import Svg, { Ellipse } from 'react-native-svg';

import { isDark, themed } from '@/ui/mode';

import { ART, CLOUD_RATIO, ISLET_RATIO, ITEM_ART } from './art';
import { clampToGrass, depthScale, ISLAND_SIZE, type Placed, type Spot } from './garden';
import { CATALOG_BY_ID, type ItemId } from './items';
import { hasOrbit, isletCount, worldGrowth } from './model';
import { useSway } from './motion';
import { clipped, world } from './theme';
import { useWorldText } from './strings';

/** the object being placed: new (no key) or one that is being moved */
export interface Ghost extends Spot {
  id: ItemId;
  key?: string;
}

// floating rocks, as shares of the island picture (u, v of their middle; width)
const ISLETS = [
  { u: 0.1, v: -0.16, w: 0.12, flip: false, ms: 6200 },
  { u: 0.9, v: -0.08, w: 0.085, flip: true, ms: 5200 },
  { u: 0.93, v: 1.06, w: 0.1, flip: false, ms: 7000 },
];

const FRONT_CLOUDS = [
  { u: 0.14, v: 0.93, w: 0.36, art: 0 },
  { u: 0.86, v: 0.99, w: 0.32, art: 1 },
];

export interface StageProps {
  width: number;
  height: number;
  /** where the middle of the island sits, from the top */
  centreY: number;
  /** width of a level-1 island at normal zoom; objects are sized from it, at every level alike */
  base: number;
  zoom: number;
  level: number;
  placed: readonly Placed[];
  ghost: Ghost | null;
  selected: string | null;
  moving: boolean;
  onGhost: (spot: Spot) => void;
  onSelect: (key: string | null) => void;
  onMove: (key: string, spot: Spot) => void;
}

export function IslandStage({ width, height, centreY, base, zoom, level, placed, ghost, selected, moving, onGhost, onSelect, onMove }: StageProps) {
  const root = useRef<ViewInstance>(null);
  const tw = useWorldText();
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const drag = useRef({ x: 0, y: 0, pan, moved: false });

  const w = base * worldGrowth(level) * zoom;
  const h = (w * ISLAND_SIZE.height) / ISLAND_SIZE.width;
  const reachX = Math.max(0, (w - width) / 2 + width * 0.12);
  const reachY = Math.max(0, (h - height * 0.45) / 2 + 36);
  const within = (v: number, max: number) => Math.min(max, Math.max(-max, v));
  const offset = { x: within(pan.x, reachX), y: within(pan.y, reachY) };
  const left = width / 2 - w / 2 + offset.x;
  const top = centreY - h / 2 + offset.y;

  const tap = (e: GestureResponderEvent) => {
    const { pageX, pageY } = e.nativeEvent;
    root.current?.measureInWindow((x, y) => {
      if (!ghost) return onSelect(null);
      onGhost(clampToGrass({ u: (pageX - x - left) / w, v: (pageY - y - top) / h }));
    });
  };

  // the object being moved is drawn as the ghost only
  const standing = placed.filter((p) => p.key !== ghost?.key);
  const pieces: (Spot & { key: string; id: ItemId; ghost: boolean })[] = [
    ...standing.map((p) => ({ ...p, ghost: false })),
    ...(ghost ? [{ key: 'ghost', id: ghost.id, u: ghost.u, v: ghost.v, ghost: true }] : []),
  ].sort((a, b) => a.v - b.v);

  return (
    <View
      ref={root}
      style={styles.root}
      onStartShouldSetResponder={() => true}
      onResponderGrant={(e) => {
        drag.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, pan: offset, moved: false };
      }}
      onResponderMove={(e) => {
        const dx = e.nativeEvent.pageX - drag.current.x;
        const dy = e.nativeEvent.pageY - drag.current.y;
        if (!drag.current.moved && Math.abs(dx) + Math.abs(dy) < 8) return;
        drag.current.moved = true;
        setPan({ x: drag.current.pan.x + dx, y: drag.current.pan.y + dy });
      }}
      onResponderRelease={(e) => {
        if (!drag.current.moved) tap(e);
      }}>
      <View style={{ position: 'absolute', left, top, width: w, height: h }}>
        {hasOrbit(level) ? (
          <Svg style={[styles.passive, { position: 'absolute', left: -w * 0.12, top: -h * 0.12 }]} width={w * 1.24} height={h * 1.24}>
            <Ellipse cx={w * 0.62} cy={h * 0.68} rx={w * 0.6} ry={h * 0.46} fill="none" stroke={isDark ? '#9FF3E0' : '#FFFFFF'} strokeWidth={2.5} opacity={0.75} />
          </Svg>
        ) : null}

        {ISLETS.slice(0, isletCount(level)).map((spot, i) => (
          <Islet key={i} spot={spot} w={w} h={h} moving={moving} />
        ))}

        <Image source={ART.island} style={[StyleSheet.absoluteFill, styles.passive]} contentFit="fill" accessibilityLabel={tw('islandA11y', { n: level })} />

        {pieces.map((p) => (
          <Piece
            key={p.key}
            piece={p}
            island={{ w, h }}
            unit={base * zoom}
            selected={!p.ghost && selected === p.key}
            onTap={() => (p.ghost ? undefined : onSelect(p.key))}
            onDrop={(spot) => (p.ghost ? onGhost(spot) : onMove(p.key, spot))}
          />
        ))}

        {FRONT_CLOUDS.map((c, i) => (
          <Image
            key={i}
            source={ART.clouds[c.art]}
            style={[styles.passive, { position: 'absolute', left: w * (c.u - c.w / 2), top: h * c.v - (w * c.w) / CLOUD_RATIO[c.art] / 2, width: w * c.w, height: (w * c.w) / CLOUD_RATIO[c.art], opacity: world.cloud }]}
          />
        ))}
      </View>
    </View>
  );
}

function Islet({ spot, w, h, moving }: { spot: (typeof ISLETS)[number]; w: number; h: number; moving: boolean }) {
  const t = useSway(moving, spot.ms);
  const size = w * spot.w;
  return (
    <Animated.View style={[styles.passive, { position: 'absolute', left: w * spot.u - size / 2, top: h * spot.v - size / ISLET_RATIO / 2, transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [-4, 5] }) }] }]}>
      <Image source={ART.islet} style={{ width: size, height: size / ISLET_RATIO, transform: [{ scaleX: spot.flip ? -1 : 1 }] }} />
    </Animated.View>
  );
}

interface PieceProps {
  piece: Spot & { id: ItemId; ghost: boolean };
  island: { w: number; h: number };
  unit: number;
  selected: boolean;
  onTap: () => void;
  onDrop: (spot: Spot) => void;
}

/** one object, standing with the bottom of its picture on its spot */
function Piece({ piece, island, unit, selected, onTap, onDrop }: PieceProps) {
  const item = CATALOG_BY_ID[piece.id];
  const art = ITEM_ART[piece.id];
  const height = unit * item.size * depthScale(piece.v);
  const width = height * art.ratio;
  const [shift, setShift] = useState<Spot | null>(null);
  const start = useRef({ x: 0, y: 0 });

  const at = (e: GestureResponderEvent) => {
    const du = (e.nativeEvent.pageX - start.current.x) / island.w;
    const dv = (e.nativeEvent.pageY - start.current.y) / island.h;
    return Math.abs(du) * island.w + Math.abs(dv) * island.h < 6 ? null : clampToGrass({ u: piece.u + du, v: piece.v + dv });
  };

  const spot = shift ?? piece;
  const box = Math.max(width, 36);
  const marked = piece.ghost || selected;
  return (
    <View
      accessible
      accessibilityRole="button"
      accessibilityLabel={piece.ghost ? `${item.label}, being placed` : item.label}
      style={{ position: 'absolute', left: spot.u * island.w - box / 2, top: spot.v * island.h - height, width: box, height, alignItems: 'center', justifyContent: 'flex-end' }}
      onStartShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        start.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
      }}
      onResponderMove={(e) => {
        const next = at(e);
        if (next) setShift(next);
      }}
      onResponderRelease={(e) => {
        const next = at(e);
        setShift(null);
        if (next) onDrop(next);
        else onTap();
      }}
      onResponderTerminate={() => setShift(null)}>
      <View style={[styles.shadow, { width: width * 0.8, height: Math.max(5, width * 0.2), borderRadius: width, bottom: -Math.max(2, width * 0.06) }]} />
      {marked ? <View style={[styles.mark, { width: width * 1.2, height: width * 0.46, borderRadius: width, bottom: -width * 0.18 }]} /> : null}
      <Image source={art.src} style={[styles.passive, { width, height, opacity: piece.ghost ? 0.88 : 1 }, isDark && styles.night]} contentFit="fill" />
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, ...clipped },
  passive: { pointerEvents: 'none' },
  shadow: { position: 'absolute', backgroundColor: 'rgba(20, 30, 14, 0.24)', pointerEvents: 'none' },
  mark: { position: 'absolute', borderWidth: 2, borderColor: '#FFFFFF', backgroundColor: 'rgba(120, 240, 160, 0.34)', pointerEvents: 'none' },
  night: { filter: [{ brightness: 0.8 }] },
}));
