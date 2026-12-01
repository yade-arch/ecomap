// EARTHCARE · Ana Ekran: greeting, bay illustration, stats strip,
// the big "Çevresel Katkı Bildir" button and four shortcut cards.
// Shown as the EcoMap "EcoPuan" tab's home.
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { type Href, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Alert, Platform, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { BayArt } from '@/earthcare/components/bay-art';
import { ds, GradientButton, IconTile, softShadow } from '@/earthcare/components/design';
import { EcHeader, EcNotice, EcScroll } from '@/earthcare/components/ui';
import { useEcPoints } from '@/earthcare/points-context';
import { ec, formatKg, formatPoints } from '@/earthcare/theme';
import { useWalk } from '@/earthcare/walk';
import { useAuth } from '@/providers/auth';

const BALANCE_INFO =
  'Onaylanan bildirim ve temizliklerin ile yerel etkinliklerden EcoPuan kazanırsın. ' +
  "Puanlarını Marmaris'teki ödüllerde kullanabilirsin.";

export function EarthcareHomeScreen() {
  const router = useRouter();
  const { userId, access, profile } = useAuth();
  const { balance, summary, lastChange, loading, error, reload } = useEcPoints();
  const [refreshing, setRefreshing] = useState(false);
  const walk = useWalk();

  const firstName = profile?.display_name?.trim().split(/\s+/)[0];

  const info = () => {
    if (Platform.OS === 'web') window.alert(BALANCE_INFO);
    else Alert.alert('EcoPuan nedir?', BALANCE_INFO);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  const go = (href: Href) => router.push(href);

  return (
    <View style={styles.flex}>
      <EcHeader variant="home" bellDot={!!lastChange} />
      <EcScroll refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ec.green} />}>
        {access.is_municipality_admin ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/municipality', params: { section: 'points' } })}
            style={({ pressed }) => [styles.adminBanner, pressed && { opacity: 0.9 }]}>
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

        {/* greeting */}
        <View style={styles.greetRow}>
          <View style={styles.flex}>
            <Text style={styles.hello} accessibilityRole="header">
              Merhaba{firstName ? `, ${firstName}` : ''} 👋
            </Text>
            <Text style={styles.helloSub}>Daha temiz bir Marmaris için bugün ne yapacaksın?</Text>
          </View>
        </View>

        {/* bay + stats strip overlapping it */}
        <View>
          <BayArt height={156} />
          <View style={styles.stats}>
            <Stat
              icon={<MaterialCommunityIcons name="hand-coin-outline" size={22} color="#22B45A" />}
              value={userId ? formatPoints(balance) : '—'}
              label="EcoPuan"
              onPress={info}
            />
            <View style={styles.divider} />
            <Stat
              icon={<MaterialCommunityIcons name="recycle" size={22} color="#16A34A" />}
              value={summary ? `${formatKg(summary.waste_kg)} kg` : '—'}
              label="Toplanan Atık"
            />
            <View style={styles.divider} />
            <Stat
              icon={<Ionicons name="trophy" size={20} color="#F2A900" />}
              value={summary ? String(summary.contributions) : '—'}
              label="Onaylı Katkı"
            />
          </View>
        </View>

        {!userId ? <EcNotice tone="info" text="EcoPuan biriktirmek ve ödül almak için giriş yap." /> : null}
        {error && !loading ? <EcNotice tone="danger" text={error} /> : null}

        <GradientButton
          label="Çevresel Katkı Bildir"
          icon="camera-outline"
          onPress={() => (userId ? go('/ecopuan/contribute') : go('/auth/sign-in'))}
        />

        <View style={styles.grid}>
          <Shortcut
            title="EcoRewards"
            sub="Ödüller"
            onPress={() => go('/ecopuan/rewards')}
            icon={
              <IconTile bg="#FFF1E0">
                <Ionicons name="gift" size={26} color="#F28C28" />
              </IconTile>
            }
          />
          <Shortcut
            title="Harita"
            sub="Sorunları Keşfet"
            onPress={() => go('/map')}
            icon={
              <IconTile bg="#E6F0FF">
                <Ionicons name="location" size={26} color="#2F6FE4" />
              </IconTile>
            }
          />
          <Shortcut
            title="Eko-Ulaşım"
            sub={
              walk.permission === 'granted'
                ? `Bugün ${formatPoints(Math.max(walk.steps, walk.server?.steps ?? 0))} adım`
                : 'Yürü, bisiklete bin'
            }
            onPress={() => go('/ecopuan/mobility')}
            icon={
              <IconTile bg="#FFF6D6">
                <MaterialCommunityIcons name="walk" size={28} color="#E39A00" />
              </IconTile>
            }
          />
          <Shortcut
            title="My World"
            sub="Kendi Ekosistemin"
            onPress={() => go('/myworld')}
            icon={
              <IconTile bg="#E3F7E9">
                <MaterialCommunityIcons name="sprout" size={28} color="#16A34A" />
              </IconTile>
            }
          />
        </View>
      </EcScroll>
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

function Shortcut({ title, sub, icon, onPress }: { title: string; sub: string; icon: ReactNode; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}: ${sub}`}
      onPress={onPress}
      style={({ pressed }) => [styles.shortcut, pressed && { transform: [{ scale: 0.98 }] }]}>
      {icon}
      <Text style={styles.shortcutTitle} numberOfLines={1}>
        {title}
      </Text>
      <Text style={styles.shortcutSub} numberOfLines={1}>
        {sub}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },

  adminBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: ec.infoSoft,
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: '#C9DDF4',
  },
  adminIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: ec.info, alignItems: 'center', justifyContent: 'center' },
  adminTitle: { fontWeight: '700', color: ec.infoDark, fontSize: 14.5 },
  adminSub: { fontWeight: '400', color: '#46627F', fontSize: 12 },

  greetRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: -4 },
  hello: { fontSize: 26, fontWeight: '800', color: ds.ink },
  helloSub: { fontSize: 15, color: ds.sub, marginTop: 4, lineHeight: 21 },

  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 22,
    marginTop: -34,
    marginHorizontal: 10,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: ds.cardBorder,
    ...softShadow,
  },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { fontSize: 20, fontWeight: '800', color: ds.ink, marginTop: 2 },
  statLabel: { fontSize: 11.5, color: ds.sub, fontWeight: '600' },
  divider: { width: 1, height: 44, backgroundColor: ds.cardBorder },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  shortcut: {
    flexBasis: '46%',
    flexGrow: 1,
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#fff',
    borderRadius: 22,
    paddingVertical: 16,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: ds.cardBorder,
    ...softShadow,
  },
  shortcutTitle: { fontSize: 15.5, fontWeight: '800', color: ds.ink, marginTop: 2 },
  shortcutSub: { fontSize: 12.5, color: ds.sub },
});
