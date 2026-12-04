// Dünyam (My World): the user's floating 3D island that heals as their contributions are approved.
//  * drag = orbit 360°, pinch / mouse wheel = zoom; tap a creature = info card
//  * level-up = light burst + camera focus + new life scaling up (see WorldScene)
//  * "Dünyanı Geliştir" opens the catalogue (World Coins only); any item can be previewed in the
//    user's own world before buying, and a purchase always asks for confirmation first.
import { Ionicons } from '@expo/vector-icons';
import { Canvas } from '@react-three/fiber';
import { useFocusEffect, useRouter } from 'expo-router';
import { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ds, GradientButton, RingProgress, softShadow, Steps } from '@/earthcare/components/design';
import { useI18n } from '@/i18n';
import { useAuth } from '@/providers/auth';
import { confirm } from '@/ui/components';

import { CAMERA_HOME, focusOn, rigPosition } from './camera';
import { CATALOG, CATALOG_BY_ID, type ItemId, ownedCount, type OwnedItems, SKY_FOR_ITEM, type SkyTheme } from './items';
import { focusPoint } from './layout';
import { LEVEL_AT, LEVELS, type Level, nextLevelInfo, stageName, type Thing, thingInfo } from './model';
import { OrbitController } from './orbit';
import { useMyWorld } from './use-my-world';
import { buyWorldItem } from './use-world-shop';
import { type WorldApi, WorldScene } from './WorldScene';
import { CoinBadge, WorldShop } from './WorldShop';
import { glassBg, isDark, paper } from '@/ui/mode';

const GLASS: ViewStyle = {
  backgroundColor: glassBg(0.82),
  borderColor: 'rgba(255, 255, 255, 0.95)',
  borderWidth: 1,
  ...softShadow,
  ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)' } as ViewStyle) : null),
};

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
  const { t } = useI18n();
  const { userId, profile } = useAuth();
  const { world, isDemo, levelUp, dismissLevelUp, reload } = useMyWorld();
  const [dev] = useState(devLevels);
  const [devLevel, setDevLevel] = useState<Level | null>(dev ? (dev.from ?? dev.level) : null);
  const [devCelebration, setDevCelebration] = useState<Celebration | null>(null);
  const [focused, setFocused] = useState(true);
  const [info, setInfo] = useState<Thing | null>(null);
  const [shopOpen, setShopOpen] = useState(false);
  const [goalsOpen, setGoalsOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [skyOverride, setSkyOverride] = useState<SkyTheme | null>(null);
  const [preview, setPreview] = useState<ItemId | null>(null);
  const [buying, setBuying] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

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
  // how clean the world is ("%N Temiz"): 10 % at the start, 100 % at level 4 (from real contributions)
  const cleanPct = Math.min(100, Math.round(10 + total * 6));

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
      setInfoOpen(false);
    });
    orbit.setNode(container.current);
    const detach = Platform.OS === 'web' ? orbit.attachWeb(container.current as unknown as HTMLElement | null) : () => {};
    return () => {
      orbit.setTapHandler(null);
      detach();
    };
  }, [orbit]);

  const thing = info ? thingInfo(info, level) : null;
  const owned: OwnedItems = dev?.items ?? world.items;
  // while previewing, the item is added (one more copy) to the user's own world
  const items: OwnedItems = preview ? { ...owned, [preview]: Math.min(CATALOG_BY_ID[preview].max, ownedCount(owned, preview) + 1) } : owned;
  const sky: SkyTheme = (preview && SKY_FOR_ITEM[preview]) || skyOverride || dev?.sky || world.sky_theme;
  const itemCount = Object.values(owned).reduce<number>((n, q) => n + (q ?? 0), 0);
  const stage = stageName(level, itemCount);

  const onBought = (id: ItemId, quantity: number, view: boolean) => {
    void reload();
    if (view) {
      setShopOpen(false);
      focusOn(orbit.rig, focusPoint(id, quantity));
    }
  };

  const startPreview = (id: ItemId) => {
    setShopOpen(false);
    setInfo(null);
    setNotice(null);
    setPreview(id);
    if (!SKY_FOR_ITEM[id]) focusOn(orbit.rig, focusPoint(id, ownedCount(owned, id) + 1));
  };

  const buyPreview = async () => {
    if (!preview) return;
    if (!userId) return router.push('/auth/sign-in');
    const item = CATALOG_BY_ID[preview];
    const ok = await confirm(`${item.name} için ${item.price} World Coins harcanacak. Onaylıyor musun?`, 'Satın al', 'Vazgeç');
    if (!ok) return;
    setBuying(true);
    const err = await buyWorldItem(preview);
    setBuying(false);
    if (err) {
      setNotice(err);
      return;
    }
    if (SKY_FOR_ITEM[preview]) setSkyOverride(SKY_FOR_ITEM[preview] ?? null);
    setNotice(`${item.name} dünyana eklendi!`);
    setPreview(null);
    void reload();
  };

  return (
    <View style={styles.root}>
      <NatureBackground theme={sky} />

      {/* title + World Coins */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <View style={styles.titleRow}>
          <View style={styles.globe}>
            <Ionicons name="earth" size={24} color={ds.gradTo} />
          </View>
          <Text style={styles.title} accessibilityRole="header">
            {t('tabs.myworld')}
          </Text>
        </View>
        <Text style={styles.subtitle}>Kendi ekosistemini geliştir!</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`World Coins: ${isDemo ? 0 : world.world_coins}. Dünyanı geliştir`}
          onPress={() => setShopOpen(true)}
          style={[styles.coinPill, GLASS, { top: insets.top + 6 }]}>
          <CoinBadge amount={isDemo ? '—' : world.world_coins} size="sm" />
          <View style={styles.coinPlus}>
            <Ionicons name="add" size={16} color={ds.ink} />
          </View>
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
        <View pointerEvents="box-none" style={styles.overlayBottom}>
          {thing ? (
            // compact chip; the details open on tap
            <View style={[styles.infoCard, GLASS]}>
              <View style={styles.infoHead}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: infoOpen }}
                  accessibilityLabel={`${thing.title}, bilgi`}
                  onPress={() => setInfoOpen((o) => !o)}
                  hitSlop={6}
                  style={styles.infoToggle}>
                  <Ionicons name="information-circle-outline" size={17} color={ds.gradTo} />
                  <Text style={styles.infoTitle} numberOfLines={1}>
                    {thing.title}
                  </Text>
                  <Ionicons name={infoOpen ? 'chevron-up' : 'chevron-down'} size={15} color={ds.sub} />
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Kapat" onPress={() => setInfo(null)} hitSlop={10}>
                  <Ionicons name="close" size={16} color={ds.sub} />
                </Pressable>
              </View>
              {infoOpen ? (
                <>
                  <Text style={styles.infoText}>{thing.role}</Text>
                  <Text style={styles.infoStatus}>{thing.status}</Text>
                </>
              ) : null}
            </View>
          ) : notice ? (
            <Pressable onPress={() => setNotice(null)} style={[styles.hint, GLASS]}>
              <Text style={styles.hintText}>{notice}</Text>
            </Pressable>
          ) : null}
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

      <View style={[styles.bottom, { paddingBottom: 14 }]}>
        {preview ? (
          // preview of a catalogue item inside the user's own world
          <View style={[styles.stageCard, GLASS]}>
            <Text style={styles.previewKicker}>Önizleme · dünyanda böyle görünecek</Text>
            <Text style={styles.stageName}>{CATALOG_BY_ID[preview].name}</Text>
            <Text style={styles.stageSub}>{CATALOG_BY_ID[preview].description}</Text>
            <View style={styles.previewRow}>
              <Pressable accessibilityRole="button" onPress={() => setPreview(null)} style={styles.cancelBtn}>
                <Text style={styles.cancelText}>Vazgeç</Text>
              </Pressable>
              {buying ? (
                <ActivityIndicator color={ds.gradTo} style={styles.flex} />
              ) : (
                <GradientButton label={`Satın al · ${CATALOG_BY_ID[preview].price} WC`} onPress={() => void buyPreview()} style={styles.flex} height={50} chevron={false} />
              )}
            </View>
          </View>
        ) : (
          <>
            {/* compact status row; tap for steps and level goals */}
            <View style={[styles.stageCard, GLASS]}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: goalsOpen }}
                accessibilityLabel={`${stage}, seviye ${level}, yüzde ${cleanPct} temiz. Ayrıntılar`}
                onPress={() => setGoalsOpen((o) => !o)}
                style={styles.stageRow}>
                <View style={styles.ringWrap}>
                  <RingProgress progress={cleanPct / 100} size={52} stroke={5} />
                  <View style={styles.ringInner} pointerEvents="none">
                    <Text style={styles.ringValue}>%{cleanPct}</Text>
                  </View>
                </View>
                <View style={styles.flex}>
                  <Text style={styles.levelBig}>Seviye {level}</Text>
                  <View style={styles.stageNameRow}>
                    <Ionicons name="leaf" size={14} color={ds.gradFrom} />
                    <Text style={styles.stageName} numberOfLines={1}>
                      {stage}
                    </Text>
                  </View>
                </View>
                {next && !(isDemo && !devLevel) ? (
                  <Text style={styles.goalValue}>
                    {Math.min(total, next.to)}/{next.to}
                  </Text>
                ) : null}
                <Ionicons name={goalsOpen ? 'chevron-up' : 'chevron-down'} size={18} color={ds.sub} />
              </Pressable>
              {goalsOpen ? (
                <>
                  <Steps count={4} current={level === 4 && !next ? 5 : level} />
                  {isDemo && !devLevel ? (
                    <Pressable accessibilityRole="button" onPress={() => router.push('/auth/sign-in')} hitSlop={6}>
                      <Text style={styles.nextText}>Giriş yap, katkılarınla dünyanı temizle ›</Text>
                    </Pressable>
                  ) : next ? (
                    <View style={styles.goals}>
                      <Text style={styles.goalsTitle}>Seviye {next.next} Hedefleri</Text>
                      <Goal done={total >= next.to} label={`${next.to} onaylı çevresel katkı`} value={`${Math.min(total, next.to)}/${next.to}`} />
                      <Goal done={(profile?.reports_count ?? 0) > 0} label="1 kirlilik bildir" value={`${Math.min(profile?.reports_count ?? 0, 1)}/1`} />
                      <Goal done={(profile?.cleans_count ?? 0) > 0} label="1 temizlik yap" value={`${Math.min(profile?.cleans_count ?? 0, 1)}/1`} />
                    </View>
                  ) : (
                    <Text style={styles.nextText}>Tüm seviyeler açıldı · dünyanı süslemeye devam et</Text>
                  )}
                </>
              ) : null}
            </View>
            <GradientButton label="Dünyanı Geliştir" icon="enter-outline" onPress={() => setShopOpen(true)} height={52} style={styles.cta} />
          </>
        )}
      </View>

      <WorldShop
        visible={shopOpen}
        userId={userId}
        onClose={() => setShopOpen(false)}
        onBought={onBought}
        onPreview={startPreview}
        onSkyChanged={(theme) => {
          setSkyOverride(theme);
          void reload();
        }}
      />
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
        style={[styles.levelUp, { top, opacity: banner, transform: [{ scale: banner.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }]}>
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
  root: { flex: 1, backgroundColor: ds.bgMid },
  flex: { flex: 1 },
  header: { alignItems: 'center', paddingHorizontal: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  globe: { width: 36, height: 36, borderRadius: 18, borderWidth: 2.5, borderColor: '#0B4A3C', backgroundColor: '#E3F7E9', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 27, fontWeight: '900', color: ds.ink },
  subtitle: { fontSize: 15.5, color: ds.sub, marginTop: 4, fontWeight: '600' },
  coinPill: { position: 'absolute', right: 8, flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 0, padding: 3 },
  coinPlus: { width: 26, height: 26, borderRadius: 13, backgroundColor: paper, alignItems: 'center', justifyContent: 'center' },
  canvas: { flex: 1, backgroundColor: 'transparent' },
  overlayBottom: { position: 'absolute', left: 14, right: 14, bottom: 22, alignItems: 'center' },
  bottom: { paddingHorizontal: 16, gap: 10, marginTop: -12 },
  cta: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  goalsHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stageCard: { borderRadius: 0, paddingHorizontal: 14, paddingVertical: 10, gap: 10, width: '100%', maxWidth: 560, alignSelf: 'center' },
  stageRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stageIcon: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },
  stageKicker: { color: ds.sub, fontSize: 14, fontWeight: '600' },
  stageName: { color: '#13994F', fontSize: 14, fontWeight: '800' },
  stageNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  ringInner: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  ringValue: { color: ds.ink, fontSize: 13, fontWeight: '900' },
  lineRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  line: { flex: 1, height: 1, backgroundColor: '#B9CCC5' },
  goalBox: { width: 22, height: 22, borderRadius: 0, borderWidth: 2, borderColor: '#B8C7C1', alignItems: 'center', justifyContent: 'center', backgroundColor: paper },
  goalBoxOn: { backgroundColor: ds.gradFrom, borderColor: ds.gradFrom },
  levelBig: { color: ds.ink, fontSize: 19, fontWeight: '900', lineHeight: 23 },
  ringWrap: { width: 52, height: 52 },
  ringSub: { color: ds.ink, fontSize: 11.5, fontWeight: '700' },
  goals: { gap: 8, borderTopWidth: 1, borderTopColor: ds.cardBorder, paddingTop: 10 },
  goalsTitle: { flex: 1, color: ds.ink, fontSize: 14.5, fontWeight: '900' },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  goalLabel: { flex: 1, color: ds.ink, fontSize: 14, fontWeight: '600' },
  goalDone: { color: ds.sub, textDecorationLine: 'line-through' },
  goalValue: { color: ds.sub, fontSize: 13, fontWeight: '800' },
  stageSub: { color: ds.sub, fontSize: 14.5, fontWeight: '600', marginTop: 2 },
  cleanTrack: { height: 10, borderRadius: 0, backgroundColor: '#E1ECE7', overflow: 'hidden' },
  cleanFill: { height: '100%', borderRadius: 0},
  nextText: { color: ds.sub, fontSize: 13, fontWeight: '600', textAlign: 'center' },
  previewKicker: { color: ds.gradTo, fontSize: 12.5, fontWeight: '800' },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cancelBtn: { height: 50, paddingHorizontal: 18, borderRadius: 0, backgroundColor: paper, borderWidth: 1, borderColor: ds.cardBorder, alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: ds.ink, fontWeight: '800', fontSize: 15 },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 0, paddingHorizontal: 14, height: 38 },
  hintText: { color: ds.ink, fontSize: 13.5, fontWeight: '600' },
  infoCard: { borderRadius: 0, paddingVertical: 7, paddingHorizontal: 10, maxWidth: 340, gap: 3 },
  infoHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  infoTitle: { color: ds.ink, fontSize: 13, fontWeight: '800', flexShrink: 1 },
  infoToggle: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 },
  infoText: { color: ds.ink, fontSize: 12, lineHeight: 16 },
  infoStatus: { color: ds.gradTo, fontSize: 11.5, fontWeight: '700' },
  levelUp: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  levelUpCard: { borderRadius: 0, paddingHorizontal: 18, paddingVertical: 14, alignItems: 'center', maxWidth: 420 },
  levelUpKicker: { color: ds.gradTo, fontSize: 13, fontWeight: '800' },
  levelUpTitle: { color: ds.ink, fontSize: 19, fontWeight: '800', textAlign: 'center', marginTop: 2 },
  levelUpText: { color: ds.sub, fontSize: 13.5, lineHeight: 19, textAlign: 'center', marginTop: 6 },
});

/** One line of the level goals: tick when done, the real counter on the right. */
function Goal({ done, label, value }: { done: boolean; label: string; value: string }) {
  return (
    <View style={styles.goalRow} accessible accessibilityLabel={`${label}: ${value}${done ? ', tamamlandı' : ''}`}>
      <View style={[styles.goalBox, done && styles.goalBoxOn]}>{done ? <Ionicons name="checkmark" size={16} color="#fff" /> : null}</View>
      <Text style={[styles.goalLabel, done && styles.goalDone]}>{label}</Text>
      <Text style={styles.goalValue}>{value}</Text>
    </View>
  );
}

/** Board background: deep sky with a sun glow, soft blurred clouds, misty mountains and
 *  layered green hills. Vector + gaussian blur, so it stays sharp at any size. */

// flat background behind the island; follows the sky theme (and dark mode)
const BG_FLAT: Record<string, string> = { day: '#BFE3F2', sunset: '#F2B48C', morning: '#F7E2A8' };

function NatureBackground({ theme }: { theme: SkyTheme }) {
  return <View style={[StyleSheet.absoluteFill, { backgroundColor: isDark ? '#0E1A16' : (BG_FLAT[theme] ?? BG_FLAT.day) }]} pointerEvents="none" />;
}
