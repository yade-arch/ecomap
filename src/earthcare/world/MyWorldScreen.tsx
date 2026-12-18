// Dünyam (My World): a floating island that starts almost empty. Approved real-world contributions
// raise the level, the island grows and every new level pays EcoPuan; World Coins buy trees,
// benches and the rest, which the user places wherever they like. The island fills the screen;
// everything else floats over it. Wide screens add the sidebar and panels of the design.
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useWalk, WALK_ENABLED } from '@/earthcare/walk';
import { useAuth } from '@/providers/auth';
import { isDark } from '@/ui/mode';

import { freeSpot, readPlaced, spareCount, type Spot, visiblePlaced } from './garden';
import { ActionButton, CoinPill, LevelCard, type Mission, Missions, num, Panel, RoundButton, Sidebar, Stats, Title, Tray } from './hud';
import { type Ghost, IslandStage } from './IslandStage';
import { CATALOG, CATALOG_BY_ID, type ItemGroup, type ItemId, ownedCount } from './items';
import { playerLevel, stageIndex, STAGES, START_SHARE, type WorldState, worldFromTotal, xpForLevel } from './model';
import { useReducedMotion } from './motion';
import { Coins, Journey, LevelUpCard, Sheet } from './sheets';
import { Sky } from './Sky';
import { itemKey, useWorldText, type WorldKey } from './strings';
import { clipped, world as theme } from './theme';
import { co2Text, useActivity, WALK_GOAL_KM } from './use-activity';
import { useGarden } from './use-garden';
import { type LevelUp, useMyWorld } from './use-my-world';
import { useWorldShop } from './use-world-shop';

const ZOOMS = [0.65, 0.82, 1, 1.3, 1.65];
const SIDEBAR = 188;
const COLUMN = 272;
/** room kept free under the island for the tray */
const TRAY = 150;

type SheetName = 'journey' | 'missions' | 'coins';

/**
 * Developer test hook, never shown in the UI (development builds on web only):
 *   ?sample=1&level=8&coins=300[&levelup=1][&fill=1]   try the page without an account (fill: four
 *   of every object in the inventory); what was placed before stays owned after a reload; nothing
 *   is sent
 */
function devSample(): { world: WorldState; levelUp: LevelUp | null } | null {
  if (!__DEV__ || Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const q = new URLSearchParams(window.location.search);
  if (q.get('sample') !== '1') return null;
  const level = Math.max(1, Number(q.get('level')) || 1);
  let kept: ReturnType<typeof readPlaced> = [];
  try {
    kept = readPlaced(JSON.parse(localStorage.getItem('ec.garden.sample') ?? 'null'));
  } catch {
    // nothing stored yet
  }
  const spareEach = q.get('fill') === '1' ? 4 : 0;
  return {
    world: worldFromTotal(0, {
      item_xp: xpForLevel(level),
      world_coins: Number(q.get('coins') ?? 100) || 0,
      level_reward_points: 30,
      items: Object.fromEntries(CATALOG.map((c) => [c.id, Math.max(spareEach, kept.filter((p) => p.id === c.id).length)])),
    }),
    levelUp: q.get('levelup') === '1' ? { level, points: 40 } : null,
  };
}

const newKey = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function MyWorldScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { userId, profile } = useAuth();
  const mine = useMyWorld();
  const walk = useWalk();
  const reduced = useReducedMotion();

  const [dev] = useState(devSample);
  const [sample, setSample] = useState(dev);
  const [focused, setFocused] = useState(true);
  const [visit, setVisit] = useState(0);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [hudHeight, setHudHeight] = useState(112);
  const [group, setGroup] = useState<ItemGroup>('nature');
  const [ghost, setGhost] = useState<Ghost | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [zoom, setZoom] = useState(2);
  const [sheet, setSheet] = useState<SheetName | null>(null);
  const [notice, setNotice] = useState<{ text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const activity = useActivity(userId, visit);
  const { shop, buy } = useWorldShop(userId, visit);
  const garden = useGarden(sample ? 'sample' : (userId ?? 'guest'));

  const reload = mine.reload;
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      setVisit((v) => v + 1);
      void reload();
      return () => setFocused(false);
    }, [reload]),
  );

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4200);
    return () => clearTimeout(timer);
  }, [notice]);
  const say = (text: string) => setNotice({ text });
  const w = useWorldText();

  // ---- what is on screen ---------------------------------------------------------------------
  const state = sample?.world ?? mine.world;
  const rank = playerLevel(state.item_xp);
  const stage = STAGES[stageIndex(rank.level)];
  const prices = shop.prices;
  const placed = visiblePlaced(garden.placed, state.items);
  const spare = (id: ItemId) => spareCount(placed, state.items, id);
  const chosen = placed.find((p) => p.key === selected) ?? null;
  const celebration = sample ? sample.levelUp : mine.levelUp;

  // ---- placing -------------------------------------------------------------------------------
  const cancel = () => {
    setGhost(null);
    setSelected(null);
    setNotice(null);
  };

  const pick = (id: ItemId) => {
    setSelected(null);
    setNotice(null);
    setGhost((g) => (g && !g.key && g.id === id ? null : { id, ...freeSpot(placed) }));
  };

  const stand = (id: ItemId, spot: Spot, bought = false) => {
    // newest first: it is always among the objects that are drawn
    garden.change((list) => [{ key: newKey(), id, u: spot.u, v: spot.v }, ...list]);
    setGhost(null);
    say(bought ? w('placedXp', { item: w(itemKey(id)), xp: CATALOG_BY_ID[id].xp }) : w('placed', { item: w(itemKey(id)) }));
  };

  const move = (key: string, spot: Spot) => garden.change((list) => list.map((p) => (p.key === key ? { ...p, u: spot.u, v: spot.v } : p)));

  const place = async () => {
    if (!ghost || busy) return;
    const { id, key, u, v } = ghost;
    if (key) {
      move(key, { u, v });
      return cancel();
    }
    if (spare(id) > 0) return stand(id, { u, v });
    const item = CATALOG_BY_ID[id];
    if (!sample) {
      if (!userId) return router.push('/auth/sign-in');
      if (shop.status === 'outdated') return say(w('shopOff'));
      if (shop.status !== 'ready') return say(shop.status === 'loading' ? w('oneMoment') : w('shopDown'));
    }
    if (ownedCount(state.items, id) >= item.max) return say(w('maxOwned'));
    if (state.world_coins < prices[id]) return say(w('needCoins', { n: prices[id] - state.world_coins, r: shop.earn.report }));
    if (sample) {
      const next = {
        ...sample.world,
        world_coins: sample.world.world_coins - prices[id],
        item_xp: sample.world.item_xp + item.xp,
        items: { ...sample.world.items, [id]: ownedCount(sample.world.items, id) + 1 },
      };
      const level = playerLevel(next.item_xp).level;
      setSample({ world: next, levelUp: level > rank.level ? { level, points: (level - rank.level) * next.level_reward_points } : sample.levelUp });
      return stand(id, { u, v }, true);
    }
    setBusy(true);
    try {
      const error = await buy(id);
      if (error) return say(error);
      await reload();
      stand(id, { u, v }, true);
    } finally {
      setBusy(false);
    }
  };

  // ---- navigation and panels -----------------------------------------------------------------
  const open = (name: SheetName) => {
    cancel();
    setSheet(name);
  };
  const leave = (href: Parameters<typeof router.push>[0]) => {
    setSheet(null);
    router.push(href);
  };

  const walkedKm = Math.max(walk.server?.distance_m ?? 0, walk.steps * 0.75) / 1000;
  const missions: Mission[] = [
    { key: 'clean', icon: 'leaf', label: w('mClean'), done: activity.cleanupsToday, goal: 3, progress: `${Math.min(3, activity.cleanupsToday)}/3`, onPress: () => leave('/(tabs)/map') },
    { key: 'photo', icon: 'camera', label: w('mPhoto'), done: activity.photosToday, goal: 1, progress: `${Math.min(1, activity.photosToday)}/1`, onPress: () => leave('/(tabs)/map') },
    ...(WALK_ENABLED
      ? [{ key: 'walk', icon: 'walk' as const, label: w('mWalk', { km: WALK_GOAL_KM }), done: walkedKm, goal: WALK_GOAL_KM, progress: `${Math.min(WALK_GOAL_KM, walkedKm).toFixed(1)}/${WALK_GOAL_KM} km`, onPress: () => leave('/(tabs)/ecopuan/mobility') }]
      : []),
  ];
  const stats = [
    { icon: 'cloud-outline' as const, value: co2Text(Math.max(activity.mobilityM, walkedKm * 1000)), label: w('co2') },
    { icon: 'sparkles-outline' as const, value: num(profile?.cleans_count ?? 0), label: w('statCleanups') },
    { icon: 'leaf-outline' as const, value: num(placed.filter((p) => p.id === 'pine_grove').length), label: w('statTrees') },
  ];

  // ---- layout --------------------------------------------------------------------------------
  const wide = size.w >= 1000 && size.w / Math.max(1, size.h) > 1.15;
  const stageWidth = wide ? size.w - SIDEBAR - COLUMN : size.w;
  const top = wide ? 84 : hudHeight;
  const room = Math.max(160, size.h - top - TRAY);
  const frame = Math.max(180, Math.min(stageWidth * (wide ? 0.82 : 1), room * 1.7, 820));
  // width of a level-1 island: the world grows from here, the objects keep their size
  const base = frame * START_SHARE;

  const hint = ghost ? w('hintGhost') : placed.length === 0 ? (userId || sample ? w('hintEmpty') : w('hintSignIn')) : null;
  const message = notice?.text ?? (chosen ? null : hint);
  const needsCoins = ghost && !ghost.key && spare(ghost.id) === 0;

  const actions = (
    <View style={styles.actions} pointerEvents="box-none">
      {message ? (
        <Panel style={styles.message}>
          <Text style={styles.messageText} accessibilityLiveRegion="polite">
            {message}
          </Text>
        </Panel>
      ) : null}
      {ghost ? (
        <View style={styles.buttons}>
          <ActionButton label={w('cancel')} icon="close" onPress={cancel} />
          <ActionButton label={ghost.key ? w('done') : busy ? w('buying') : w('place')} icon={ghost.key ? 'checkmark' : 'add'} coins={needsCoins ? prices[ghost.id] : undefined} primary disabled={busy} onPress={() => void place()} />
        </View>
      ) : chosen ? (
        <View style={styles.buttons}>
          <ActionButton
            label={w('move')}
            icon="move"
            primary
            onPress={() => {
              setGhost({ id: chosen.id, key: chosen.key, u: chosen.u, v: chosen.v });
              setSelected(null);
            }}
          />
          <ActionButton
            label={w('putAway')}
            icon="archive-outline"
            onPress={() => {
              garden.change((list) => list.filter((p) => p.key !== chosen.key));
              cancel();
              say(w('backInInventory', { item: w(itemKey(chosen.id)) }));
            }}
          />
          <ActionButton label={w('close')} icon="close" onPress={cancel} />
        </View>
      ) : null}
    </View>
  );

  const zoomButtons = (
    <>
      <RoundButton icon="add" label={w('zoomIn')} onPress={() => setZoom((z) => Math.min(ZOOMS.length - 1, z + 1))} />
      <RoundButton icon="remove" label={w('zoomOut')} onPress={() => setZoom((z) => Math.max(0, z - 1))} />
    </>
  );

  const tray = (
    <Tray
      group={group}
      onGroup={setGroup}
      picked={ghost && !ghost.key ? ghost.id : null}
      prices={prices}
      spare={spare}
      onPick={pick}
      actions={actions}
    />
  );

  return (
    <View style={styles.root} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {focused ? <StatusBar style={isDark ? 'light' : 'dark'} /> : null}
      {size.w === 0 ? null : (
        <>
          <Sky width={size.w} height={size.h} moving={focused && !reduced} />
          {/* on wide screens the island is centred between the sidebar and the right column */}
          <View style={[styles.stage, wide && { left: SIDEBAR }]}>
            <IslandStage
              width={stageWidth}
              height={size.h}
              centreY={top + room * 0.5}
              base={base}
              zoom={ZOOMS[zoom]}
              level={rank.level}
              placed={placed}
              ghost={ghost}
              selected={selected}
              moving={focused && !reduced && !sheet}
              onGhost={(spot) => setGhost((g) => g && { ...g, ...spot })}
              onSelect={(key) => {
                setNotice(null);
                setSelected(key);
              }}
              onMove={move}
            />
          </View>

          {wide ? (
            <>
              <View style={styles.side}>
                <Sidebar
                  links={[
                    { label: w('home'), icon: 'home-outline', onPress: () => router.push('/(tabs)/ecopuan') },
                    { label: w('map'), icon: 'location-outline', onPress: () => router.push('/(tabs)/map') },
                    { label: w('title'), icon: 'earth', active: true, onPress: cancel },
                    { label: w('coins'), icon: 'bag-outline', onPress: () => open('coins') },
                    { label: w('leaderboard'), icon: 'stats-chart-outline', onPress: () => router.push('/(tabs)/leaderboard') },
                    { label: w('settings'), icon: 'settings-outline', onPress: () => router.push('/(tabs)/profile') },
                  ]}
                />
              </View>
              <View style={styles.wideTitle} pointerEvents="none">
                <Title subtitle={w(stage.key as WorldKey)} />
              </View>
              <View style={styles.column} pointerEvents="box-none">
                <View style={styles.coinRow}>
                  <CoinPill coins={state.world_coins} onPress={() => open('coins')} />
                </View>
                <LevelCard rank={rank} reward={state.level_reward_points} onPress={() => open('journey')} />
                <Panel style={styles.card}>
                  <Missions missions={missions} />
                </Panel>
                <Panel style={styles.card}>
                  <Stats stats={stats} />
                </Panel>
              </View>
              <View style={styles.wideButtons}>
                <RoundButton icon="map-outline" label={w('journey')} onPress={() => open('journey')} />
                {zoomButtons}
              </View>
              <View style={[styles.bottom, { left: SIDEBAR + 12, right: COLUMN }]} pointerEvents="box-none">
                {tray}
              </View>
            </>
          ) : (
            <>
              <View style={[styles.hud, { paddingTop: insets.top + 8 }]} pointerEvents="box-none" onLayout={(e) => setHudHeight(e.nativeEvent.layout.height)}>
                <View style={styles.row} pointerEvents="box-none">
                  <Title subtitle={w(stage.key as WorldKey)} />
                  <CoinPill coins={state.world_coins} onPress={() => open('coins')} />
                </View>
                <LevelCard rank={rank} reward={state.level_reward_points} onPress={() => open('journey')} style={styles.levelNarrow} />
              </View>
              <View style={[styles.buttonsColumn, { top: hudHeight + 8 }]}>
                <RoundButton icon="map-outline" label={w('journey')} onPress={() => open('journey')} />
                <RoundButton icon="flag-outline" label={w('missionsA11y')} onPress={() => open('missions')} />
                {zoomButtons}
              </View>
              <View style={[styles.bottom, styles.bottomNarrow]} pointerEvents="box-none">
                {tray}
              </View>
            </>
          )}
        </>
      )}

      <Sheet visible={sheet === 'journey'} title={w('journey')} onClose={() => setSheet(null)}>
        <Journey rank={rank} reward={state.level_reward_points} />
      </Sheet>
      <Sheet visible={sheet === 'missions'} title={w('today')} onClose={() => setSheet(null)}>
        <Missions missions={missions} />
        <Stats stats={stats} />
      </Sheet>
      <Sheet visible={sheet === 'coins'} title={w('coins')} onClose={() => setSheet(null)}>
        <Coins coins={state.world_coins} earn={shop.earn} history={sample ? [] : shop.history} />
      </Sheet>
      {celebration && focused ? (
        <LevelUpCard level={celebration.level} points={celebration.points} onClose={() => (sample ? setSample({ ...sample, levelUp: null }) : mine.dismissLevelUp())} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.sky[1], ...clipped },
  stage: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  hud: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 12, paddingBottom: 6, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  levelNarrow: { alignSelf: 'stretch', maxWidth: 440 },
  buttonsColumn: { position: 'absolute', right: 10, gap: 8 },
  bottom: { position: 'absolute', bottom: 8 },
  bottomNarrow: { left: 8, right: 8 },
  actions: { alignItems: 'center', gap: 8 },
  buttons: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' },
  message: { paddingHorizontal: 14, paddingVertical: 7, maxWidth: 420 },
  messageText: { color: theme.ink, fontSize: 12, fontWeight: '700', textAlign: 'center' },
  side: { position: 'absolute', left: 0, top: 0, bottom: 0, flexDirection: 'row' },
  wideTitle: { position: 'absolute', left: SIDEBAR + 20, top: 18 },
  column: { position: 'absolute', right: 14, top: 14, width: COLUMN - 22, gap: 10 },
  coinRow: { alignItems: 'flex-end' },
  card: { padding: 12 },
  wideButtons: { position: 'absolute', left: SIDEBAR + 16, top: '36%', gap: 8 },
});
