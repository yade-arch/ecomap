// EARTHCARE · Ana Ekran (reference board, light version): a question line, the user's city photo
// running edge to edge and fading softly into the mint page at its bottom, a white glass
// stats card overlapping the photo, the glowing "Çevresel Katkı Bildir" button, the big My World
// card and three small cards.
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { type Href, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Alert, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { AssistantButton } from '@/earthcare/assistant/AssistantButton';
import { cityPhoto } from '@/earthcare/city-photos';
import { Avatar, ds, GradientButton, IconTile, softShadow } from '@/earthcare/components/design';
import { LevelBadge } from '@/earthcare/components/levels';
import { EcHeader, EcNotice } from '@/earthcare/components/ui';
import { levelFor } from '@/earthcare/levels';
import { useEcPoints } from '@/earthcare/points-context';
import { ec, formatKg, formatPoints, MAX_CONTENT_WIDTH } from '@/earthcare/theme';
import { useWalk } from '@/earthcare/walk';
import { HomeCard } from '@/earthcare/world/HomeCard';
import { cachedItemXp } from '@/earthcare/world/use-my-world';
import { useI18n } from '@/i18n';
import { useAuth } from '@/providers/auth';
import { glassBg, isDark } from '@/ui/mode';

const BALANCE_INFO =
  'Onaylanan bildirim ve temizliklerin ile yerel etkinliklerden EcoPuan kazanırsın. ' +
  'Puanlarınla QR Kod bölümünden çay ya da kahve alabilirsin.';

// the page colour the photo melts into (same as the header)
const PAGE = ds.bgTop;

export function EarthcareHomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { t } = useI18n();
  const { userId, access, profile } = useAuth();
  const { balance, earned, summary, loading, error, reload } = useEcPoints();
  const [refreshing, setRefreshing] = useState(false);
  const walk = useWalk();

  const photo = cityPhoto(profile?.city);
  const photoHeight = Math.round(Math.min(width * 0.5, 230));
  const go = (href: Href) => router.push(href);
  const level = levelFor(earned ?? profile?.total_points ?? 0);
  const steps = walk.permission === 'granted' ? Math.max(walk.steps, walk.server?.steps ?? 0) : null;

  const info = () => {
    if (Platform.OS === 'web') window.alert(BALANCE_INFO);
    else Alert.alert('EcoPuan nedir?', BALANCE_INFO);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  return (
    <View style={styles.root}>
      <EcHeader variant="home" />
      <ScrollView style={styles.flex} contentContainerStyle={styles.scroll} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ec.green} />}>
        {/* city photo, edge to edge, melting into the page at the top and bottom */}
        <View style={[styles.photo, { height: photoHeight }]}>
          <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={400} accessibilityLabel={`${photo.city} manzarası`} />
          {isDark ? <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(8, 16, 13, 0.38)' }]} pointerEvents="none" /> : null}
          <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
            <Defs>
              <LinearGradient id="homePhotoFade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={PAGE} stopOpacity={0} />
                <Stop offset="0.55" stopColor={PAGE} stopOpacity={0} />
                <Stop offset="0.82" stopColor={PAGE} stopOpacity={0.6} />
                <Stop offset="1" stopColor={PAGE} stopOpacity={1} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#homePhotoFade)" />
          </Svg>
          <Text style={styles.credit} pointerEvents="none">
            {photo.credit}
          </Text>
        </View>

        <View style={[styles.body, styles.column]}>
          {/* white glass stats card overlapping the photo */}
          <View style={styles.stats}>
            <Stat icon={<MaterialCommunityIcons name="hand-coin-outline" size={28} color="#22B45A" />} value={userId ? formatPoints(balance) : '—'} label="EcoPuan" onPress={info} />
            <View style={styles.divider} />
            <Stat icon={<MaterialCommunityIcons name="recycle" size={28} color="#16A34A" />} value={summary ? `${formatKg(summary.waste_kg)} kg` : '—'} label="Toplanan Atık" />
            <View style={styles.divider} />
            <Stat icon={<Ionicons name="trophy" size={26} color="#F2A900" />} value={summary ? String(summary.contributions) : '—'} label="Onaylı Katkı" />
          </View>

          {userId && profile ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`${profile.display_name}, ${level.current.name}. Profil`} onPress={() => go('/profile')} style={({ pressed }) => [styles.me, pressed && styles.pressed]}>
              <Avatar name={profile.display_name} uri={profile.avatar_url} size={48} />
              <View style={styles.flex}>
                <Text style={styles.meName} numberOfLines={1}>
                  {profile.display_name}
                </Text>
                <Text style={styles.meSub} numberOfLines={1}>
                  {level.current.name} • {level.next ? `${level.next.name} için ${formatPoints(level.remaining)} EC` : 'En üst seviye'}
                </Text>
                <View style={styles.meTrack}>
                  <View style={[styles.meFill, { width: `${Math.round(level.progress * 100)}%`, backgroundColor: level.current.tint }]} />
                </View>
              </View>
              <LevelBadge level={level.current} reached size={44} />
            </Pressable>
          ) : null}

          {access.is_municipality_admin ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/municipality', params: { section: 'points' } })}
              style={({ pressed }) => [styles.adminBanner, pressed && styles.pressed]}>
              <View style={styles.adminIcon}>
                <Ionicons name="shield-checkmark" size={20} color={ec.white} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.adminTitle}>Puan Yönetimi</Text>
                <Text style={styles.adminSub}>Vatandaş puanlarını anlık görüntüle ve düzenle</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={ec.infoDark} />
            </Pressable>
          ) : null}
          {!userId ? <EcNotice tone="info" text="EcoPuan biriktirmek ve ödül almak için giriş yap." /> : null}
          {error && !loading ? <EcNotice tone="danger" text={error} /> : null}

          <View style={styles.ctaGlow}>
            <GradientButton label="Çevresel Katkı Bildir" icon="camera-outline" height={64} onPress={() => (userId ? go('/ecopuan/contribute') : go('/auth/sign-in'))} />
          </View>

          <HomeCard title={t('tabs.myworld')} itemXp={cachedItemXp(profile?.id)} onPress={() => go('/myworld')} />

          <View style={styles.grid}>
            <Card
              title="Başarılarım"
              sub="Rozetler"
              onPress={() => go('/ecopuan/rewards')}
              icon={
                <IconTile bg="#FFF1E0">
                  <Ionicons name="ribbon" size={26} color="#F28C28" />
                </IconTile>
              }
            />
            <Card
              title="QR Kod"
              sub="Çay ve Kahve"
              onPress={() => go('/ecopuan/qr')}
              icon={
                <IconTile bg="#E6F7EE">
                  <Ionicons name="qr-code" size={24} color="#0B8F5A" />
                </IconTile>
              }
            />
            <Card
              title="Harita"
              sub="Sorunları Keşfet"
              onPress={() => go('/map')}
              icon={
                <IconTile bg="#E6F0FF">
                  <Ionicons name="location" size={26} color="#2F6FE4" />
                </IconTile>
              }
            />
            <Card
              title="Görevler"
              sub={steps != null ? `Bugün ${formatPoints(steps)} adım` : 'Günlük Hedefler'}
              onPress={() => go('/ecopuan/mobility')}
              icon={
                <IconTile bg="#FFF6D6">
                  <MaterialCommunityIcons name="target" size={28} color="#E39A00" />
                </IconTile>
              }
            />
          </View>

          {/* footer card: white, soft shadow, kept clear of the chat button at the bottom right */}
          <View style={styles.team}>
            <Image source={require('@/assets/images/high-voltage.png')} style={styles.teamLogo} contentFit="contain" accessibilityLabel="İTK High Voltage logosu" />
            <Text style={styles.teamText}>İTK High Voltage tarafından geliştirildi</Text>
          </View>
        </View>
      </ScrollView>
      <AssistantButton />
    </View>
  );
}

function Stat({ icon, value, label, onPress }: { icon: ReactNode; value: string; label: string; onPress?: () => void }) {
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={`${label}: ${value}`} onPress={onPress} disabled={!onPress} style={styles.stat}>
      {icon}
      <Text style={styles.statValue} numberOfLines={1}>
        {value}
      </Text>
      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

function Card({ title, sub, icon, onPress }: { title: string; sub: string; icon: ReactNode; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}: ${sub}`} onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      {icon}
      <Text style={styles.cardTitle} numberOfLines={1}>
        {title}
      </Text>
      <Text style={styles.cardSub} numberOfLines={1}>
        {sub}
      </Text>
    </Pressable>
  );
}

const glass = {
  backgroundColor: glassBg(0.82),
  borderWidth: 1,
  borderColor: ds.cardBorder,
  ...softShadow,
  ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)' } as object) : null),
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAGE },
  flex: { flex: 1 },
  scroll: { paddingBottom: 110 },
  column: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', paddingHorizontal: 16 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
  photo: { width: '100%', overflow: 'hidden' },
  credit: { position: 'absolute', right: 10, bottom: 46, color: 'rgba(255,255,255,0.7)', fontSize: 9 },
  body: { gap: 16, marginTop: -52 },
  stats: { flexDirection: 'row', alignItems: 'center', borderRadius: 0, paddingVertical: 16, ...glass },
  stat: { flex: 1, alignItems: 'center', gap: 3 },
  statValue: { fontSize: 22, fontWeight: '900', color: ds.ink, marginTop: 4 },
  statLabel: { fontSize: 12, color: ds.sub, fontWeight: '600' },
  divider: { width: 1, height: 56, backgroundColor: ds.cardBorder },
  adminBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: ec.infoSoft, borderRadius: 0, padding: 12, borderWidth: 1, borderColor: '#C9DDF4' },
  adminIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: ec.info, alignItems: 'center', justifyContent: 'center' },
  adminTitle: { fontWeight: '700', color: ec.infoDark, fontSize: 14.5 },
  adminSub: { fontWeight: '400', color: '#46627F', fontSize: 12 },
  ctaGlow:
    Platform.OS === 'web'
      ? ({ borderRadius: 0, boxShadow: '0 0 0 4px rgba(120,235,160,0.35), 0 10px 28px rgba(34,180,90,0.45)' } as object)
      : { borderRadius: 0, shadowColor: '#34C76F', shadowOpacity: 0.5, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 9 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  me: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, ...glass },
  meName: { fontSize: 16, fontWeight: '900', color: ds.ink },
  meSub: { fontSize: 12.5, fontWeight: '600', color: ds.sub, marginTop: 1 },
  meTrack: { height: 6, backgroundColor: ds.track, overflow: 'hidden', marginTop: 6 },
  meFill: { height: '100%' },
  team: { flexDirection: 'row', alignItems: 'center', gap: 14, alignSelf: 'center', width: '100%', maxWidth: 420, marginTop: 4, marginBottom: 12, paddingVertical: 14, paddingHorizontal: 16, backgroundColor: isDark ? ds.card : '#FFFFFF', borderWidth: 1, borderColor: ds.cardBorder, ...softShadow },
  teamLogo: { width: 64, height: 64 },
  teamText: { flex: 1, fontSize: 13.5, fontWeight: '700', color: ds.ink, lineHeight: 19 },
  card: { flexGrow: 1, flexBasis: '45%', alignItems: 'flex-start', gap: 3, borderRadius: 0, paddingVertical: 12, paddingHorizontal: 10, ...glass },
  cardTitle: { fontSize: 13.5, fontWeight: '900', color: ds.ink, marginTop: 5 },
  cardSub: { fontSize: 11, color: ds.sub },
});
