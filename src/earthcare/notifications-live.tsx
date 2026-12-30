// Live notifications for the whole app. One Realtime subscription to the user's own
// notifications gives the unread number on the bell. Phone notifications come from the server
// (push.ts). Only when this phone has no push token, the app shows its own 4 second banner and
// (native) a local notification while it is in the background but still alive.
import { Ionicons } from '@expo/vector-icons';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { useRouter } from 'expo-router';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/i18n';
import { countUnread, markNotificationRead, markNotificationsRead } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import type { AppNotification } from '@/lib/types';
import { useAuth } from '@/providers/auth';

import { ds, softShadow } from './components/design';
import { notificationText } from './notification-text';
import { ensurePushChannel, hasRemotePush, keepPushRegistered, listenForPushTaps, PUSH_CHANNEL_ID, registerPush, requestPushPermission } from './push';
import { themed } from '@/ui/mode';

interface NotificationsValue {
  unread: number;
  /** read the number again from the server */
  refresh: () => Promise<void>;
  /** marks everything read (the bell goes to 0 at once) */
  markAllRead: () => Promise<void>;
}

const Ctx = createContext<NotificationsValue | null>(null);
const BANNER_MS = 4000;
/** Phone notification for a message that arrived while the app is in the background. */
async function ringPhone(title: string, body: string, url: string) {
  if (Platform.OS === 'web') return;
  try {
    const Notifications = await import('expo-notifications');
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    await ensurePushChannel();
    await Notifications.scheduleNotificationAsync({
      content: { title, body, data: { url } },
      trigger: Platform.OS === 'android' ? { channelId: PUSH_CHANNEL_ID } : null,
    });
  } catch {
    // a missing phone notification is never an error for the user
  }
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { ready, userId } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  // a tapped push opens its report, also when the tap started the app. Waits for `ready`:
  // before that the screens are not mounted and the navigation would be lost.
  useEffect(() => {
    if (!ready) return;
    return listenForPushTaps((url, notificationId) => {
      router.push(url as never);
      if (notificationId) void markNotificationRead(notificationId).catch(() => {});
    });
  }, [ready, router]);
  const [unread, setUnread] = useState(0);
  const [banner, setBanner] = useState<{ id: string; text: string; reportId: string | null } | null>(null);
  const [slide] = useState(() => new Animated.Value(0));
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  const refresh = useCallback(async () => {
    if (!userId) return setUnread(0);
    try {
      setUnread(await countUnread());
    } catch {
      // keep the last number
    }
  }, [userId]);

  const markAllRead = useCallback(async () => {
    setUnread(0);
    try {
      await markNotificationsRead();
    } catch {
      void refresh();
    }
  }, [refresh]);

  const showBanner = useCallback(
    (n: AppNotification) => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      setBanner({ id: n.id, text: notificationText(n, tRef.current), reportId: n.report_id });
      slide.setValue(0);
      Animated.timing(slide, { toValue: 1, duration: 220, useNativeDriver: true }).start();
      hideTimer.current = setTimeout(() => {
        Animated.timing(slide, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => setBanner(null));
      }, BANNER_MS);
    },
    [slide],
  );

  useEffect(() => {
    if (!userId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUnread(0);
      return;
    }
    void refresh();
    void requestPushPermission().then(() => registerPush());
    const stopTokens = keepPushRegistered();
    let recount: ReturnType<typeof setTimeout> | null = null;
    const channel: RealtimeChannel = supabase
      .channel(`notifications-${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, (payload) => {
        const row = payload.new as AppNotification;
        setUnread((n) => n + 1);
        // with a push token the phone shows the server's push (also in the foreground)
        if (hasRemotePush()) return;
        if (AppState.currentState === 'active') showBanner(row);
        else void ringPhone('EarthCare', notificationText(row, tRef.current), row.report_id ? `/report/${row.report_id}` : '/notifications');
      })
      // read / deleted elsewhere: count again after the burst
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, () => {
        if (recount) clearTimeout(recount);
        recount = setTimeout(() => void refresh(), 400);
      })
      .subscribe();
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => {
      if (recount) clearTimeout(recount);
      if (hideTimer.current) clearTimeout(hideTimer.current);
      appState.remove();
      stopTokens();
      void supabase.removeChannel(channel);
    };
  }, [userId, refresh, showBanner]);

  const value = useMemo(() => ({ unread, refresh, markAllRead }), [unread, refresh, markAllRead]);

  const open = () => {
    if (!banner) return;
    const reportId = banner.reportId;
    setBanner(null);
    if (reportId) router.push({ pathname: '/report/[id]', params: { id: reportId } });
    else router.push('/notifications');
  };

  return (
    <Ctx.Provider value={value}>
      {children}
      {banner ? (
        <Animated.View
          pointerEvents="box-none"
          style={[styles.wrap, { top: insets.top + 8, opacity: slide, transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }] }]}>
          <Pressable accessibilityRole="alert" accessibilityLabel={banner.text} onPress={open} style={styles.banner}>
            <View style={styles.icon}>
              <Ionicons name="notifications" size={18} color="#fff" />
            </View>
            <Text style={styles.text} numberOfLines={3}>
              {banner.text}
            </Text>
          </Pressable>
        </Animated.View>
      ) : null}
    </Ctx.Provider>
  );
}

/** Bell state for headers and menus. Outside the provider it reports "nothing unread". */
export function useNotifications(): NotificationsValue {
  return useContext(Ctx) ?? { unread: 0, refresh: async () => {}, markAllRead: async () => {} };
}

const styles = themed(() => StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, zIndex: 50, alignItems: 'center' },
  banner: { width: '100%', maxWidth: 560, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, backgroundColor: ds.card, borderWidth: 1, borderColor: ds.gradFrom, borderLeftWidth: 5, ...softShadow },
  icon: { width: 32, height: 32, borderRadius: 16, backgroundColor: ds.gradTo, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, fontSize: 13.5, fontWeight: '700', color: ds.ink },
}));
