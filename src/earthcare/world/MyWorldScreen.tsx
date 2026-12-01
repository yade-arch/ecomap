// My World tab: a full-screen real-time 3D cove that heals as the user's contributions are approved.
//  * drag = orbit 360°, pinch / mouse wheel = zoom (limits keep the camera above ground and water)
//  * tap a fish, the seagrass, a pine, the turtle, litter... = glass info card
//  * level-up = light burst + camera focus + new life scaling up (see WorldScene)
//  * World Shop ("Dünyanı Geliştir"): World Coins only, items are added to the 3D world
import { Ionicons } from '@expo/vector-icons';
import { Canvas } from '@react-three/fiber';
import { useFocusEffect, useRouter } from 'expo-router';
import { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ds, GradientButton, RingProgress, softShadow, SoftBackground, Steps } from '@/earthcare/components/design';
import { useEcPoints } from '@/earthcare/points-context';
import { ec } from '@/earthcare/theme';
import { useAuth } from '@/providers/auth';

import { CAMERA_HOME, focusOn, rigPosition } from './camera';
import { CATALOG, type ItemId, type OwnedItems, type SkyTheme } from './items';
import { focusPoint } from './layout';
import { LEVEL_AT, LEVELS, type Level, nextLevelInfo, type Thing, thingInfo } from './model';
import { OrbitController } from './orbit';
import { useMyWorld } from './use-my-world';
import { type WorldApi, WorldScene } from './WorldScene';
import { CoinBadge, WorldShop } from './WorldShop';

const GLASS: ViewStyle = {
  backgroundColor: 'rgba(255, 255, 255, 0.88)',
  borderColor: 'rgba(255, 255, 255, 0.95)',
  borderWidth: 1,
  ...softShadow,
  ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)' } as ViewStyle) : null),
};

/** Extra goals per level (shown with the level requirement; only contributions decide the level). */
const KG_GOAL: Record<Level, number> = { 1: 2, 2: 5, 3: 15, 4: 30 };
const CLEANUP_GOAL: Record<Level, number> = { 1: 1, 2: 1, 3: 3, 4: 5 };

const START_POSITION = rigPosition({ ...CAMERA_HOME, target: CAMERA_HOME.target.clone() }).toArray() as [number, number, number];

/**
 * Developer test hook, never shown in the UI (development builds on web only):
 *   ?level=3          open the world at level 3
 *   ?level=4&from=2   start at level 2 and play the level-up transformation to 4
 *   &items=all        draw every shop item (max copies);  &sky=sunset|morning  try a sky
 * Release builds ignore it (`__DEV__` is false), so users always see their real level.
 */
function devLevels(): { level: Level; from: Level | null; items: OwnedItems | null; sky: SkyTheme | null } | null {
  if (!__DEV__ || Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const q = new URLSearchParams(window.location.search);
  const lv = Number(q.get('level'));
  const from = Number(q.get('from'));
  if (!(lv >= 1 && lv <= 4)) return null;
  const sky = q.get('sky');
  return {
    level: lv as Level,
    from: from >= 1 && from <= 4 ? (from as Level) : null,
    items: q.get('items') === 'all' ? Object.fromEntries(CATALOG.map((c) => [c.id, c.max])) : null,
    sky: sky === 'sunset' || sky === 'morning' ? sky : null,
  };
}

type Celebration = { level: Level; at: number };

export function MyWorldScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { world, isDemo, levelUp, dismissLevelUp, reload } = useMyWorld();
  const { userId, profile } = useAuth();
  const { summary } = useEcPoints();
  const [goalsOpen, setGoalsOpen] = useState(false);
  const [dev] = useState(devLevels);
  const [devLevel, setDevLevel] = useState<Level | null>(dev ? (dev.from ?? dev.level) : null);
  const [devCelebration, setDevCelebration] = useState<Celebration | null>(null);
  const [focused, setFocused] = useState(true);
  const [info, setInfo] = useState<Thing | null>(null);
  const [help, setHelp] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [skyOverride, setSkyOverride] = useState<SkyTheme | null>(null);
  const [touched, setTouched] = useState(false);

  // dev hook: play the transformation from `from` to `level` once the scene is up
  useEffect(() => {
    if (!dev?.from || dev.from === dev.level) return;
    const timer = setTimeout(() => {
      if (dev.level > (dev.from ?? 0)) setDevCelebration({ level: dev.level, at: Date.now() });
      setDevLevel(dev.level);
    }, 2500);
    return () => clearTimeout(timer);
  }, [dev]);

  const level: Level = devLevel ?? world.current_level;
  const total = devLevel ? LEVEL_AT[devLevel] : world.approved_contributions;
  const next = nextLevelInfo(total);

  // the newest celebration wins (server level-up or a dev preview)
  const celebration: Celebration | null =
    devCelebration && (!levelUp || devCelebration.at > levelUp.at) ? devCelebration : levelUp;

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  // ---- camera + gestures (imperative, outside React state) -------------------------------
  const [orbit] = useState(() => new OrbitController());
  const apiRef = useRef<WorldApi | null>(null);
  const container = useRef<ComponentRef<typeof View>>(null);

  useEffect(() => {
    orbit.setTapHandler((nx, ny) => {
      setInfo(apiRef.current?.pick(nx, ny) ?? null);
      setTouched(true);
    });
    orbit.setNode(container.current);
    const detach = Platform.OS === 'web' ? orbit.attachWeb(container.current as unknown as HTMLElement | null) : () => {};
    return () => {
      orbit.setTapHandler(null);
      detach();
    };
  }, [orbit]);

  const thing = info ? thingInfo(info, level) : null;

  const sky: SkyTheme = skyOverride ?? dev?.sky ?? world.sky_theme;
  const items: OwnedItems = dev?.items ?? world.items;

  const onBought = (id: ItemId, quantity: number, view: boolean) => {
    void reload();
    if (view) {
      setShopOpen(false);
      focusOn(orbit.rig, focusPoint(id, quantity));
    }
  };

  return (
    <View style={styles.root}>
      <SoftBackground />
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Text style={styles.title} accessibilityRole="header">
          My World
        </Text>
        <Text style={styles.subtitle}>Kendi ekosistemini geliştir!</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`World Coins: ${isDemo ? 0 : world.world_coins}. Mağazayı aç`}
          onPress={() => setShopOpen(true)}
          style={[styles.coinPill, { top: insets.top + 14 }]}>
          <CoinBadge amount={isDemo ? '—' : world.world_coins} size="sm" />
        </Pressable>
      </View>

      {/* the floating island */}
      <View style={styles.flex}>
        <View ref={container} style={styles.flex} onLayout={() => orbit.measure()} {...orbit.panHandlers}>
          <Canvas
            style={styles.canvas}
            dpr={[1, 2]}
            flat
            frameloop={focused && !shopOpen ? 'always' : 'never'}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
            camera={{ fov: 50, near: 0.5, far: 2500, position: START_POSITION }}>
            <WorldScene level={level} theme={sky} items={items} rig={orbit.rig} apiRef={apiRef} levelUpAt={celebration?.at ?? 0} />
          </Canvas>
        </View>
        <View pointerEvents="box-none" style={styles.overlay}>
          <Pressable accessibilityRole="button" accessibilityLabel="Kamerayı sıfırla" onPress={() => orbit.reset()} style={[styles.round, GLASS, styles.resetBtn]}>
            <Ionicons name="scan-outline" size={20} color={ds.ink} />
          </Pressable>
          <View pointerEvents="box-none" style={styles.overlayBottom}>
            {thing ? (
              <View style={[styles.infoCard, GLASS]}>
                <View style={styles.infoHead}>
                  <Text style={styles.infoTitle}>{thing.title}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel="Kapat" onPress={() => setInfo(null)} hitSlop={10}>
                    <Ionicons name="close" size={20} color={ds.ink} />
                  </Pressable>
                </View>
                <Text style={styles.infoLabel}>Ekosistemdeki rolü</Text>
                <Text style={styles.infoText}>{thing.role}</Text>
                <Text style={styles.infoLabel}>Durumu</Text>
                <Text style={styles.infoText}>{thing.status}</Text>
              </View>
            ) : !touched ? (
              <View style={[styles.hint, GLASS]}>
                <Ionicons name="hand-left-outline" size={16} color={ds.ink} />
                <Text style={styles.hintText}>Döndür, yakınlaş, bir canlıya dokun</Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>

      {celebration ? (
        <LevelUpOverlay
          key={celebration.at}
          level={celebration.level}
          top={insets.top + 90}
          onDone={() => {
            setDevCelebration(null);
            dismissLevelUp();
          }}
        />
      ) : null}

      {/* level card (reference: "Seviye 2 · Temiz Kıyılar" + ring + steps) */}
      <View style={styles.panel}>
        <View style={styles.levelHead} accessible accessibilityLabel={`Seviye ${level}: ${LEVELS[level].name}`}>
          <View style={styles.flex}>
            <Text style={styles.levelNum}>Seviye {level}</Text>
            <Text style={styles.levelTitle} numberOfLines={1}>
              {LEVELS[level].name}
            </Text>
          </View>
          <RingProgress progress={next ? next.progress : 1} size={64} stroke={7} />
        </View>
        <Steps count={4} current={level === 4 && !next ? 5 : level} />
        {isDemo && !devLevel ? (
          <Pressable accessibilityRole="button" onPress={() => router.push('/auth/sign-in')} hitSlop={6}>
            <Text style={styles.progressText}>Giriş yap, onaylanan katkılarınla dünyanı canlandır ›</Text>
          </Pressable>
        ) : (
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: goalsOpen }} onPress={() => setGoalsOpen((v) => !v)} style={styles.goalsToggle}>
            <Text style={styles.progressText} numberOfLines={1}>
              {next ? `Seviye ${next.next} için ${next.remaining} onaylı katkı kaldı` : 'Ekosistemin tamamen sağlıklı!'}
            </Text>
            <Text style={styles.goalsToggleText}>Hedefler</Text>
            <Ionicons name={goalsOpen ? 'chevron-up' : 'chevron-down'} size={16} color={ds.gradTo} />
          </Pressable>
        )}
        {goalsOpen && !isDemo ? (
          <View style={styles.goals}>
            <Text style={styles.goalsTitle}>Seviye {level} Hedefleri</Text>
            <Goal label={next ? `${next.to} çevresel katkı bildir` : `${LEVEL_AT[4]}+ çevresel katkı`} value={total} target={next ? next.to : LEVEL_AT[4]} />
            <Goal label={`${KG_GOAL[level]} kg atık topla`} value={summary?.waste_kg ?? 0} target={KG_GOAL[level]} unit="kg" />
            <Goal label={`${CLEANUP_GOAL[level]} temizlik etkinliğine katıl`} value={profile?.cleans_count ?? 0} target={CLEANUP_GOAL[level]} />
          </View>
        ) : null}
        <View style={styles.bottomRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Nasıl çalışır?" onPress={() => setHelp(true)} style={styles.helpBtn}>
            <Ionicons name="help" size={22} color={ds.ink} />
          </Pressable>
          <GradientButton label="Dünyanı Geliştir" icon="storefront-outline" onPress={() => setShopOpen(true)} style={styles.flex} height={52} />
        </View>
      </View>

      <WorldShop
        visible={shopOpen}
        userId={userId}
        onClose={() => setShopOpen(false)}
        onBought={onBought}
        onSkyChanged={(theme) => {
          setSkyOverride(theme);
          void reload();
        }}
      />

      <Modal visible={help} transparent animationType="fade" onRequestClose={() => setHelp(false)}>
        <Pressable style={styles.backdrop} onPress={() => setHelp(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <Text style={styles.sheetTitle}>My World nasıl gelişir?</Text>
            <Text style={styles.sheetText}>
              Bildirdiğin ya da temizlediğin her atık yapay zekâ veya yetkililer tarafından onaylandığında koyun biraz daha
              canlanır.
            </Text>
            {([1, 2, 3, 4] as Level[]).map((lv) => (
              <View key={lv} style={[styles.levelRow, lv === level && styles.levelRowOn]}>
                <Text style={styles.levelRowTitle}>
                  Seviye {lv} — {LEVELS[lv].name}
                </Text>
                <Text style={styles.levelRowSub}>
                  {lv === 4 ? `${LEVEL_AT[4]}+ onaylı katkı` : `${LEVEL_AT[lv]}–${LEVEL_AT[(lv + 1) as Level] - 1} onaylı katkı`} · {LEVELS[lv].description}
                </Text>
              </View>
            ))}
            <Text style={styles.sheetSub}>İki ayrı puan</Text>
            <Text style={styles.sheetText}>
              <Text style={styles.bold}>EcoPuan</Text> gerçek dünya puanındır; gerçek hayattaki ödüllerde kullanılır. <Text style={styles.bold}>World Coins</Text> yalnızca My World mağazasında geçer. İkisi de onaylanan katkılarla kazanılır ama birbirine dönüşmez: mağazada alışveriş yapmak EcoPuan&apos;ını hiç değiştirmez. Koyunun temizlenmesi de yalnızca gerçek katkılarına bağlıdır, satın alınamaz.
            </Text>
            <Text style={styles.sheetHint}>Parmağınla sürükleyerek koyun etrafında dön, iki parmakla yakınlaş, bir canlıya dokunarak onu tanı.</Text>
            <Pressable accessibilityRole="button" onPress={() => setHelp(false)} style={styles.sheetBtn}>
              <Text style={styles.sheetBtnText}>Tamam</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function Goal({ label, value, target, unit }: { label: string; value: number; target: number; unit?: string }) {
  const done = value >= target;
  const shown = unit ? `${Math.min(value, target).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}/${target}` : `${Math.min(value, target)}/${target}`;
  return (
    <View style={styles.goal} accessible accessibilityLabel={`${label}: ${shown}${done ? ', tamamlandı' : ''}`}>
      <View style={[styles.goalBox, done && styles.goalBoxDone]}>{done ? <Ionicons name="checkmark" size={14} color="#fff" /> : null}</View>
      <Text style={[styles.goalLabel, done && styles.goalLabelDone]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={styles.goalValue}>{shown}</Text>
    </View>
  );
}

/** White light burst + "new level" banner; animates on mount, then reports done. */
function LevelUpOverlay({ level, top, onDone }: { level: Level; top: number; onDone: () => void }) {
  const [flash] = useState(() => new Animated.Value(0.9));
  const [banner] = useState(() => new Animated.Value(0));
  const native = Platform.OS !== 'web';
  useEffect(() => {
    Animated.timing(flash, { toValue: 0, duration: 1400, useNativeDriver: native }).start();
    Animated.sequence([
      Animated.spring(banner, { toValue: 1, useNativeDriver: native, friction: 6 }),
      Animated.delay(3800),
      Animated.timing(banner, { toValue: 0, duration: 400, useNativeDriver: native }),
    ]).start(({ finished }) => {
      if (finished) onDone();
    });
    // runs once per celebration (the parent re-keys this component)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#FFFBEA', opacity: flash }]} />
      <Animated.View
        pointerEvents="box-none"
        style={[
          styles.levelUp,
          { top, opacity: banner, transform: [{ scale: banner.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] },
        ]}>
        <Pressable onPress={onDone} style={[styles.levelUpCard, GLASS]}>
          <Text style={styles.levelUpKicker}>Yeni seviye!</Text>
          <Text style={styles.levelUpTitle}>
            Seviye {level} — {LEVELS[level].name}
          </Text>
          <Text style={styles.levelUpText}>{LEVELS[level].description}</Text>
        </Pressable>
      </Animated.View>
    </>
  );
}


const styles = StyleSheet.create({
  header: { alignItems: 'center', paddingHorizontal: 16, paddingBottom: 4 },
  title: { fontSize: 28, fontWeight: '900', color: ds.ink },
  subtitle: { fontSize: 15, color: ds.sub, marginTop: 2, fontWeight: '600' },
  canvas: { flex: 1, backgroundColor: 'transparent' },
  overlay: { ...StyleSheet.absoluteFill },
  resetBtn: { position: 'absolute', right: 14, top: 6 },
  overlayBottom: { position: 'absolute', left: 14, right: 14, bottom: 10, alignItems: 'center' },
  panel: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: ds.cardBorder,
    ...softShadow,
  },
  helpBtn: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F7F4', borderWidth: 1, borderColor: ds.cardBorder },
  root: { flex: 1, backgroundColor: ds.bgMid },
  flex: { flex: 1 },
  top: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingHorizontal: 12 },
  levelCard: { borderRadius: 24, padding: 12, gap: 10, maxWidth: 460 },
  levelHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  kicker: { color: ds.gradTo, fontSize: 12, fontWeight: '800' },
  levelNum: { color: ds.ink, fontSize: 24, fontWeight: '900' },
  levelTitle: { color: ds.sub, fontSize: 14, fontWeight: '700' },
  progressText: { flex: 1, color: ds.sub, fontSize: 12.5, fontWeight: '600' },
  goalsToggle: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  goalsToggleText: { color: ds.gradTo, fontSize: 12.5, fontWeight: '800' },
  goals: { borderRadius: 18, padding: 12, gap: 9, backgroundColor: '#F4FAF7' },
  goalsTitle: { color: ds.ink, fontSize: 15.5, fontWeight: '900' },
  goal: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  goalBox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: '#BFD3CA', backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  goalBoxDone: { backgroundColor: ds.gradFrom, borderColor: ds.gradFrom },
  goalLabel: { flex: 1, color: ds.ink, fontSize: 13.5, fontWeight: '600' },
  goalLabelDone: { color: ds.sub },
  goalValue: { color: ds.ink, fontSize: 13.5, fontWeight: '800' },
  goalsNote: { color: ds.sub, fontSize: 11.5, lineHeight: 16 },
  sideButtons: { gap: 10, alignItems: 'flex-end' },
  alignEnd: { alignSelf: 'flex-end' },
  coinPill: { position: 'absolute', right: 14 },
  shopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: '#ffd34d',
    borderWidth: 1,
    borderColor: '#f5b301',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  shopText: { color: '#5a3700', fontWeight: '800', fontSize: 14 },
  sheetSub: { fontSize: 15, fontWeight: '800', color: ec.ink, marginTop: 4 },
  bold: { fontWeight: '800' },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  bottom: { position: 'absolute', left: 12, right: 12, bottom: 12, gap: 10 },
  bottomRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 22, paddingHorizontal: 14, height: 40, alignSelf: 'center' },
  hintText: { color: ds.ink, fontSize: 14, fontWeight: '600' },
  infoCard: { borderRadius: 20, padding: 14, maxWidth: 460 },
  infoHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 4 },
  infoTitle: { color: ds.ink, fontSize: 16, fontWeight: '800', flexShrink: 1 },
  infoLabel: { color: ds.gradTo, fontSize: 11, fontWeight: '700', marginTop: 8 },
  infoText: { color: ds.ink, fontSize: 13.5, lineHeight: 19, marginTop: 2 },
  levelUp: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  levelUpCard: { borderRadius: 22, paddingHorizontal: 18, paddingVertical: 14, alignItems: 'center', maxWidth: 420 },
  levelUpKicker: { color: ds.gradTo, fontSize: 13, fontWeight: '800' },
  levelUpTitle: { color: ds.ink, fontSize: 19, fontWeight: '800', textAlign: 'center', marginTop: 2 },
  levelUpText: { color: ds.sub, fontSize: 13.5, lineHeight: 19, textAlign: 'center', marginTop: 6 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: ec.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 10 },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: ec.ink },
  sheetText: { fontSize: 14, color: ec.text, lineHeight: 20 },
  levelRow: { borderRadius: 14, padding: 10, backgroundColor: ec.bg },
  levelRowOn: { backgroundColor: ec.mint, borderWidth: 1, borderColor: ec.mintBorder },
  levelRowTitle: { fontWeight: '800', color: ec.ink, fontSize: 14 },
  levelRowSub: { color: ec.text, fontSize: 12.5, marginTop: 2, lineHeight: 17 },
  sheetHint: { color: ec.muted, fontSize: 12.5 },
  sheetBtn: { backgroundColor: ec.green, borderRadius: 14, paddingVertical: 12, alignItems: 'center', marginTop: 4 },
  sheetBtnText: { color: ec.white, fontWeight: '800', fontSize: 15 },
});

