// Shared EARTHCARE building blocks (header, cards, balance, buttons, reward glyphs).
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { type Href, useFocusEffect, useRouter } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { type ComponentProps, type ReactNode, useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type RefreshControlProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cardShadow, ec, ecSpace, formatPoints, MAX_CONTENT_WIDTH, rewardTints } from '../theme';
import { ds, GradientButton, softShadow, SoftBackground } from './design';
import { BrandMark } from './logos';
import { isDark, paper, themed } from '@/ui/mode';
import { useNotifications } from '@/earthcare/notifications-live';
import { type StringKey, useI18n } from '@/i18n';
import { WALK_ENABLED } from '@/earthcare/walk';
import { useAuth } from '@/providers/auth';

export type IonName = ComponentProps<typeof Ionicons>['name'];

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------
export function EcScroll({
  children,
  refreshControl,
  maxWidth = MAX_CONTENT_WIDTH,
  contentStyle,
}: {
  children: ReactNode;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  maxWidth?: number;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={styles.screen}>
      <SoftBackground />
      <ScrollView
        style={styles.transparent}
        contentContainerStyle={[styles.scrollContent, { maxWidth }, contentStyle]}
        refreshControl={refreshControl}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="interactive">
        {children}
      </ScrollView>
    </View>
  );
}

/** The EcoPuan tab's home. Typed-routes lists it as /ecopuan/index; the real URL is /ecopuan. */
export const ECOPUAN_HOME = '/ecopuan' as Href;

// Only what the bottom bar does not already offer (Ana Sayfa, Dünyam, Harita, Sıralama, Profil).
const MENU: { label: StringKey; icon: IonName; href: Href }[] = [
  { label: 'menu.contribute', icon: 'camera-outline', href: '/ecopuan/contribute' },
  { label: 'menu.achievements', icon: 'ribbon-outline', href: '/ecopuan/rewards' },
  { label: 'menu.qr', icon: 'qr-code-outline', href: '/ecopuan/qr' },
  { label: 'menu.mobility', icon: WALK_ENABLED ? 'walk-outline' : 'bicycle-outline', href: '/ecopuan/mobility' },
  { label: 'menu.history', icon: 'time-outline', href: '/ecopuan/history' },
  { label: 'notif.title', icon: 'notifications-outline', href: '/notifications' },
  { label: 'menu.news', icon: 'sparkles-outline', href: '/whats-new' as Href },
];

/** EarthCare menu (opened from the ≡ button): the main app's sections plus the EcoPuan screens. */
function AppMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { userId, signOut } = useAuth();
  const { unread } = useNotifications();
  const { t } = useI18n();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.menuBackdrop} onPress={onClose} accessibilityLabel={t('common.close')}>
        <Pressable style={[styles.menuPanel, { paddingTop: insets.top + 16 }]} onPress={() => {}}>
          <View style={styles.menuHead}>
            <Text style={styles.menuTitle}>EarthCare</Text>
          </View>
          {MENU.map((item) => (
            <Pressable
              key={item.label}
              accessibilityRole="button"
              onPress={() => {
                onClose();
                router.navigate(item.href);
              }}
              style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: ec.mint }]}>
              <Ionicons name={item.icon} size={21} color={ec.green} />
              <Text style={styles.menuLabel}>{t(item.label)}</Text>
              {item.label === 'notif.title' && unread > 0 ? (
                <View style={styles.menuCount}>
                  <Text style={styles.menuCountText}>{unread > 99 ? '99+' : unread}</Text>
                </View>
              ) : null}
            </Pressable>
          ))}
          <View style={styles.menuSep} />
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              onClose();
              if (userId) void signOut();
              else router.push('/auth/sign-in');
            }}
            style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: ec.mint }]}>
            <Ionicons name={userId ? 'log-out-outline' : 'log-in-outline'} size={21} color={userId ? ec.danger : ec.green} />
            <Text style={[styles.menuLabel, userId && { color: ec.danger }]}>{t(userId ? 'common.signOut' : 'common.signIn')}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/**
 * The one EARTHCARE header, the same on every main page: menu (tab pages) or back (inner pages)
 * on the left, the EARTHCARE logo in the middle, the bell with its unread number on the right.
 * A page title goes on its own line under it.
 */
export function EcHeader({
  variant,
  title,
  titleIcon,
  showBell = true,
  bellDot = false,
  overlay = false,
}: {
  variant: 'home' | 'sub';
  /** transparent, white icons: sits on top of a photo */
  overlay?: boolean;
  title?: string;
  titleIcon?: IonName;
  showBell?: boolean;
  bellDot?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { unread } = useNotifications();
  const { t } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  // dark status-bar icons on the light header
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle(overlay || isDark ? 'light' : 'dark');
    }, [overlay]),
  );
  return (
    <View style={[styles.header, overlay && styles.headerOverlay, { paddingTop: insets.top + 8 }]}>
      <View style={[styles.headerRow, { maxWidth: MAX_CONTENT_WIDTH }]}>
        {variant === 'home' ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t('menu.open')} onPress={() => setMenuOpen(true)} hitSlop={10} style={styles.headerBtn}>
            <Ionicons name="menu" size={27} color={overlay ? '#fff' : ds.ink} />
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('menu.back')}
            onPress={() => (router.canGoBack() ? router.back() : router.replace(ECOPUAN_HOME))}
            hitSlop={10}
            style={[styles.headerBtn, styles.backBtn]}>
            <Ionicons name="chevron-back" size={22} color={ds.ink} />
          </Pressable>
        )}
        <View style={styles.headerCenter}>
          <View style={styles.brandRow}>
            <BrandMark size={30} />
            <Text style={[styles.brand, overlay && styles.brandOverlay]}>EARTHCARE</Text>
          </View>
        </View>
        {showBell ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={unread > 0 ? `${t('notif.title')} (${unread})` : t('notif.title')}
            onPress={() => router.push('/notifications')}
            hitSlop={10}
            style={styles.headerBtn}>
            <Ionicons name={unread > 0 ? 'notifications' : 'notifications-outline'} size={25} color={overlay ? '#fff' : ds.ink} />
            {unread > 0 ? (
              <View style={styles.bellCount}>
                <Text style={styles.bellCountText}>{unread > 99 ? '99+' : unread}</Text>
              </View>
            ) : bellDot ? (
              <View style={styles.bellDot} />
            ) : null}
          </Pressable>
        ) : (
          <View style={styles.headerBtn} />
        )}
      </View>
      {title ? (
        <View style={[styles.titleRow, { maxWidth: MAX_CONTENT_WIDTH }]}>
          {titleIcon ? <Ionicons name={titleIcon} size={22} color={ds.gradTo} /> : null}
          <Text style={[styles.headerTitle, overlay && styles.brandOverlay]} numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
        </View>
      ) : null}
      <AppMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

// ---------------------------------------------------------------------------
// Balance
// ---------------------------------------------------------------------------
export function BalanceCard({
  balance,
  compact = false,
  unit = 'EC',
  flash,
  onInfo,
  footer,
}: {
  balance: number | null;
  compact?: boolean;
  unit?: 'Puan' | 'EC';
  flash?: { delta: number; at: number } | null;
  onInfo?: () => void;
  footer?: ReactNode;
}) {
  const [pulse] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!flash) return;
    pulse.setValue(1);
    Animated.timing(pulse, { toValue: 0, duration: 2200, useNativeDriver: false }).start();
  }, [flash, pulse]);
  const bg = pulse.interpolate({ inputRange: [0, 1], outputRange: [ec.mint, flash && flash.delta < 0 ? '#FFE3E0' : '#C8EBC9'] });

  return (
    <Animated.View style={[styles.balance, compact && styles.balanceCompact, { backgroundColor: bg }]}>
      <View style={[styles.balanceLeaf, compact && { width: 54, height: 54 }]}>
        <MaterialCommunityIcons name="hand-coin-outline" size={compact ? 30 : 36} color={ec.green} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.balanceLabel}>EcoPuan Bakiyeniz:</Text>
        <View style={styles.balanceRow}>
          <Text style={[styles.balanceValue, compact && { fontSize: 28, lineHeight: 36 }]} accessibilityLiveRegion="polite">
            {formatPoints(balance)} {unit}
          </Text>
          {flash ? (
            <Animated.Text style={[styles.flash, { opacity: pulse, color: flash.delta < 0 ? ec.danger : ec.green }]}>
              {flash.delta > 0 ? '+' : ''}
              {formatPoints(flash.delta)}
            </Animated.Text>
          ) : null}
        </View>
        {footer}
      </View>
      {onInfo ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Bilgi" onPress={onInfo} hitSlop={10} style={styles.infoBtn}>
          <Ionicons name="information-circle-outline" size={22} color={ec.green} />
        </Pressable>
      ) : (
        <View pointerEvents="none" style={styles.sparkle}>
          <Ionicons name="sparkles" size={18} color={ec.greenBright} />
        </View>
      )}
    </Animated.View>
  );
}

export function StatTile({ icon, value, label }: { icon: ReactNode; value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <View style={styles.statTop}>
        {icon}
        <Text style={styles.statValue} numberOfLines={1}>
          {value}
        </Text>
      </View>
      <Text style={styles.statLabel} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Buttons
// ---------------------------------------------------------------------------
export function PrimaryButton({
  label,
  icon,
  onPress,
  loading,
  disabled,
  style,
  tone = 'green',
}: {
  label: string;
  icon?: IonName;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  tone?: 'green' | 'danger' | 'outline';
}) {
  const inactive = !!(disabled || loading);
  const fg = tone === 'outline' ? ec.green : ec.white;
  if (tone === 'green') {
    return <GradientButton label={label} icon={icon} onPress={onPress} loading={loading} disabled={disabled} chevron={false} style={style} height={56} />;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: !!loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primary,
        tone === 'danger' && { backgroundColor: ec.danger },
        tone === 'outline' && styles.outline,
        inactive && { opacity: 0.55 },
        pressed && { transform: [{ scale: 0.98 }], opacity: 0.92 },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={22} color={fg} /> : null}
          <Text style={[styles.primaryLabel, { color: fg }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Rewards
// ---------------------------------------------------------------------------
export function RewardGlyph({ icon, size = 26, color }: { icon: string; size?: number; color?: string }) {
  const tint = rewardTints[icon] ?? rewardTints.bicycle;
  const c = color ?? tint.fg;
  if (icon === 'leaf' || icon === 'water' || icon === 'recycle' || icon === 'tree') {
    return <MaterialCommunityIcons name={icon === 'tree' ? 'pine-tree' : icon} size={size} color={c} />;
  }
  if (icon === 'bread') return <MaterialCommunityIcons name="baguette" size={size} color={c} />;
  if (icon === 'bicycle') return <MaterialCommunityIcons name="bicycle" size={size + 2} color={c} />;
  if (icon === 'tea') return <MaterialCommunityIcons name="tea-outline" size={size} color={c} />;
  if (icon === 'cafe') return <MaterialCommunityIcons name="coffee-outline" size={size} color={c} />;
  if (icon === 'car') return <MaterialCommunityIcons name="car-outline" size={size} color={c} />;
  return <Ionicons name="gift-outline" size={size} color={c} />;
}

export function SectionHeader({ icon, title, action, onAction }: { icon?: IonName; title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionRow}>
      <View style={styles.sectionLeft}>
        {icon ? <Ionicons name={icon} size={20} color={ec.green} /> : null}
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {action ? (
        <Pressable accessibilityRole="link" onPress={onAction} hitSlop={8} style={styles.sectionAction}>
          <Text style={styles.sectionActionText}>{action}</Text>
          <Ionicons name="chevron-forward" size={14} color={ec.green} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function EcNotice({ tone, text }: { tone: 'success' | 'danger' | 'info'; text: string }) {
  const map = {
    success: { bg: ec.mint, fg: ec.green, icon: 'checkmark-circle' as IonName },
    danger: { bg: ec.dangerSoft, fg: ec.danger, icon: 'alert-circle' as IonName },
    info: { bg: '#EEF4FB', fg: ec.info, icon: 'information-circle' as IonName },
  }[tone];
  return (
    <View style={[styles.notice, { backgroundColor: map.bg }]} accessibilityRole="alert">
      <Ionicons name={map.icon} size={20} color={map.fg} />
      <Text style={[styles.noticeText, { color: map.fg }]}>{text}</Text>
    </View>
  );
}

export function LiveBadge({ live }: { live: boolean }) {
  return (
    <View style={[styles.live, { backgroundColor: live ? ec.mint : '#F1F1F1' }]}>
      <View style={[styles.liveDot, { backgroundColor: live ? ec.greenBright : '#9E9E9E' }]} />
      <Text style={[styles.liveText, { color: live ? ec.green : ec.muted }]}>{live ? 'Canlı' : 'Bağlanıyor'}</Text>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: ds.bgMid },
  transparent: { flex: 1, backgroundColor: 'transparent' },
  scrollContent: { width: '100%', alignSelf: 'center', padding: ecSpace.lg, paddingBottom: 110, gap: ecSpace.lg },

  header: { backgroundColor: ds.bgTop, paddingBottom: 10, paddingHorizontal: ecSpace.lg },
  headerOverlay: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 5, backgroundColor: 'transparent' },
  brandOverlay: { color: '#fff' },
  headerRow: { width: '100%', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerBtn: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  backBtn: { borderRadius: 0, backgroundColor: paper, ...softShadow },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerTitle: { fontWeight: '900', fontSize: 21, color: ds.ink },
  titleRow: { width: '100%', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 10, paddingHorizontal: 4 },
  bellCount: { position: 'absolute', top: 1, right: 0, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, backgroundColor: ec.notifyDot, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: ds.bgTop },
  bellCountText: { color: '#fff', fontSize: 10.5, fontWeight: '900' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brand: { fontWeight: '900', fontSize: 22, letterSpacing: 0.8, color: '#0B5C3B' },
  bellDot: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: ec.notifyDot,
    borderWidth: 1.5,
    borderColor: ds.bgTop,
  },

  card: { backgroundColor: ec.card, borderRadius: 0, padding: ecSpace.lg, borderWidth: 1, borderColor: ds.cardBorder, ...softShadow },

  balance: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 0,
    paddingVertical: 18,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: ec.mintBorder,
    ...cardShadow,
  },
  balanceCompact: { paddingVertical: 14 },
  balanceLeaf: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: ec.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: ec.mintBorder,
  },
  balanceLabel: { fontWeight: '600', color: ec.text, fontSize: 14 },
  balanceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' },
  balanceValue: { fontWeight: '800', color: ec.header, fontSize: 32, lineHeight: 42 },
  flash: { fontWeight: '700', fontSize: 16 },
  infoBtn: { alignSelf: 'flex-start' },
  sparkle: { alignSelf: 'flex-start' },

  stat: {
    flex: 1,
    backgroundColor: ec.card,
    borderRadius: 0,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: ec.line,
    ...cardShadow,
  },
  statTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statValue: { fontWeight: '700', color: ec.ink, fontSize: 18 },
  statLabel: { fontWeight: '400', color: ec.muted, fontSize: 11, lineHeight: 14, marginTop: 2 },

  primary: {
    minHeight: 54,
    borderRadius: 0,
    backgroundColor: ec.green,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 18,
  },
  outline: { backgroundColor: ec.white, borderWidth: 1.5, borderColor: ec.green },
  primaryLabel: { fontWeight: '600', fontSize: 17 },

  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { fontWeight: '700', color: ec.ink, fontSize: 17 },
  sectionAction: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  sectionActionText: { fontWeight: '500', color: ec.green, fontSize: 12.5 },

  notice: { flexDirection: 'row', gap: 10, alignItems: 'center', padding: 12, borderRadius: 0},
  noticeText: { flex: 1, fontWeight: '500', fontSize: 13.5 },

  menuBackdrop: { flex: 1, backgroundColor: ec.overlay, flexDirection: 'row' },
  menuPanel: { width: 280, maxWidth: '82%', backgroundColor: ec.card, paddingHorizontal: 12, gap: 2 },
  menuHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 8, paddingBottom: 14 },
  menuTitle: { fontWeight: '800', fontSize: 20, color: ec.ink },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, paddingHorizontal: 8, borderRadius: 0},
  menuLabel: { flex: 1, fontWeight: '600', fontSize: 15, color: ec.ink },
  menuSep: { height: 1, backgroundColor: ds.cardBorder, marginVertical: 8 },
  menuCount: { minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: ec.notifyDot, alignItems: 'center', justifyContent: 'center' },
  menuCountText: { color: '#fff', fontSize: 11.5, fontWeight: '900' },

  live: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 0},
  liveDot: { width: 8, height: 8, borderRadius: 4 },
  liveText: { fontWeight: '600', fontSize: 11.5 },
}));
