// Bildirimler: newest first, unread ones on a light green background. Opening one marks it read
// and goes to the report it is about (the map shows it too). New ones arrive live: the provider
// in the root layout listens to the user's notifications and this list refreshes with it.
// The server stores only a type + data; the text is built here in the user's language.
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { ds, softShadow } from '@/earthcare/components/design';
import { EcHeader, EcScroll } from '@/earthcare/components/ui';
import { notificationText } from '@/earthcare/notification-text';
import { useNotifications } from '@/earthcare/notifications-live';
import { ec } from '@/earthcare/theme';
import { formatDateTime, useI18n } from '@/i18n';
import { fetchNotifications, markNotificationRead } from '@/lib/api';
import type { AppNotification } from '@/lib/types';
import { useAuth } from '@/providers/auth';
import { isDark } from '@/ui/mode';

const UNREAD_BG = isDark ? '#173A2B' : '#E7F8EC';

export default function NotificationsScreen() {
  const { t, language } = useI18n();
  const { userId } = useAuth();
  const router = useRouter();
  const { unread, markAllRead, refresh } = useNotifications();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems(await fetchNotifications());
    } catch {
      // keep the list
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (userId) void load();
      else setLoading(false);
    }, [userId, load]),
  );

  // a new one arrived while this page is open: the bell number moved, so load the list again
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (userId) void load();
  }, [unread, userId, load]);

  const open = (n: AppNotification) => {
    if (!n.read_at) {
      setItems((list) => list.map((x) => (x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x)));
      void markNotificationRead(n.id).then(refresh).catch(() => {});
    }
    if (n.report_id) router.push({ pathname: '/report/[id]', params: { id: n.report_id } });
  };

  const readAll = () => {
    setItems((list) => list.map((x) => (x.read_at ? x : { ...x, read_at: new Date().toISOString() })));
    void markAllRead();
  };

  const hasUnread = items.some((n) => !n.read_at);

  return (
    <View style={styles.flex}>
      <EcHeader variant="sub" title={t('notif.title')} titleIcon="notifications-outline" showBell={false} />
      <EcScroll
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={ec.green}
            onRefresh={() => {
              setRefreshing(true);
              void load();
              void refresh();
            }}
          />
        }>
        {!userId ? (
          <View style={styles.empty}>
            <Ionicons name="notifications-outline" size={44} color={ec.muted} />
            <Text style={styles.emptyText}>{t('err.notAuthenticated')}</Text>
          </View>
        ) : loading ? (
          <ActivityIndicator color={ec.green} style={styles.loader} />
        ) : (
          <>
            {hasUnread ? (
              <Pressable accessibilityRole="button" onPress={readAll} style={({ pressed }) => [styles.readAll, pressed && styles.pressed]}>
                <Ionicons name="checkmark-done" size={18} color={ds.gradTo} />
                <Text style={styles.readAllText}>{t('notif.markRead')}</Text>
              </Pressable>
            ) : null}
            {items.length === 0 ? (
              <View style={styles.empty}>
                <Ionicons name="notifications-off-outline" size={44} color={ec.muted} />
                <Text style={styles.emptyText}>{t('notif.empty')}</Text>
              </View>
            ) : null}
            {items.map((n) => (
              <Pressable
                key={n.id}
                accessibilityRole="button"
                accessibilityLabel={`${n.read_at ? '' : 'Okunmamış. '}${notificationText(n, t)}`}
                onPress={() => open(n)}
                style={({ pressed }) => [styles.item, !n.read_at && styles.unread, pressed && styles.pressed]}>
                <View style={[styles.icon, !n.read_at && { backgroundColor: ds.gradTo }]}>
                  <Ionicons name={n.read_at ? 'notifications-outline' : 'notifications'} size={18} color={n.read_at ? ds.gradTo : '#fff'} />
                </View>
                <View style={styles.body}>
                  <Text style={[styles.title, !n.read_at && styles.titleUnread]}>{notificationText(n, t)}</Text>
                  <Text style={styles.muted}>{formatDateTime(n.created_at, language)}</Text>
                </View>
                {n.report_id ? <Ionicons name="chevron-forward" size={18} color={ec.muted} /> : null}
              </Pressable>
            ))}
          </>
        )}
      </EcScroll>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loader: { padding: 30 },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 50 },
  emptyText: { color: ec.muted, fontSize: 14, textAlign: 'center' },
  readAll: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 46, borderWidth: 1.5, borderColor: ds.gradTo, backgroundColor: ds.card },
  readAllText: { color: ds.gradTo, fontWeight: '800', fontSize: 14.5 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, minHeight: 64, backgroundColor: ds.card, borderWidth: 1, borderColor: ds.cardBorder, ...softShadow },
  unread: { backgroundColor: UNREAD_BG, borderColor: ds.gradFrom },
  pressed: { opacity: 0.85 },
  icon: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#E3F7E9', alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 3 },
  title: { fontSize: 14, color: ds.ink, fontWeight: '600', lineHeight: 19 },
  titleUnread: { fontWeight: '800' },
  muted: { fontSize: 12, color: ds.sub },
});
