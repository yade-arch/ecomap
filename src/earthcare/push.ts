// Remote push (Expo push service): arrives even when the app is closed.
// Android needs a Firebase project (google-services.json in the build + FCM key in Expo); without it
// getting the token fails and the app simply keeps its in-app notifications.
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import type { DevicePushToken } from 'expo-notifications';
import { AppState, Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

// A new id on purpose: Android never raises the importance of an existing channel, and older builds
// created "new-reports" with DEFAULT importance (no banner). Keep in step with render.ts and app.json.
export const PUSH_CHANNEL_ID = 'alerts';
const OLD_CHANNEL_ID = 'new-reports';
const TOKEN_KEY = 'ec.push.token';
const ASKED_KEY = 'ec.notif.asked2';

let registered: string | null = null;

/** true once this phone receives remote pushes (then no extra local notification is needed). */
export const hasRemotePush = () => registered !== null;

/** Creates the HIGH channel. Android 13+ shows the permission window only after a channel exists. */
export async function ensurePushChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const Notifications = await import('expo-notifications');
  await Notifications.setNotificationChannelAsync(PUSH_CHANNEL_ID, { name: 'Bildirimler', importance: Notifications.AndroidImportance.HIGH, sound: 'default' });
  await Notifications.deleteNotificationChannelAsync(OLD_CHANNEL_ID);
}

/** Asks for the permission once per install, the first time someone is signed in. */
export async function requestPushPermission(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const Notifications = await import('expo-notifications');
    await ensurePushChannel();
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return;
    if (!current.canAskAgain || localStorage.getItem(ASKED_KEY)) {
      console.warn('[push] notification permission denied: enable it in the phone settings');
      return;
    }
    const answer = await Notifications.requestPermissionsAsync();
    localStorage.setItem(ASKED_KEY, '1');
    if (!answer.granted) console.warn('[push] notification permission refused by the user');
  } catch (e) {
    console.warn('[push] permission request failed', e);
  }
}

/** Saves this phone's push token for the signed-in user. Safe to call again and again. */
export async function registerPush(devicePushToken?: DevicePushToken): Promise<void> {
  if (Platform.OS === 'web' || !Device.isDevice) return;
  try {
    const Notifications = await import('expo-notifications');
    await ensurePushChannel();
    if (!(await Notifications.getPermissionsAsync()).granted) {
      console.warn('[push] not registered: no notification permission');
      return;
    }
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId, devicePushToken });
    const { error } = await supabase.rpc('register_push_token', { p_token: token, p_platform: Platform.OS });
    if (error) {
      console.warn('[push] token not saved', error.code, error.message);
      return;
    }
    registered = token;
    localStorage.setItem(TOKEN_KEY, token);
  } catch (e) {
    // on Android this is where a build without google-services.json fails
    console.warn('[push] registration not available', e);
  }
}

/** Registers again when Google/Apple change the device token, or after the permission was switched on in the phone settings. */
export function keepPushRegistered(): () => void {
  if (Platform.OS === 'web') return () => {};
  let stop = () => {};
  let cancelled = false;
  void import('expo-notifications')
    .then((Notifications) => {
      if (cancelled) return;
      let last = '';
      const tokens = Notifications.addPushTokenListener((device) => {
        // asking for the Expo token can fire this again with the same device token
        const value = JSON.stringify(device.data);
        if (value === last) return;
        last = value;
        void registerPush(device);
      });
      const appState = AppState.addEventListener('change', (state) => {
        if (state === 'active' && !hasRemotePush()) void registerPush();
      });
      stop = () => {
        tokens.remove();
        appState.remove();
      };
    })
    .catch((e) => console.warn('[push] token listener not available', e));
  return () => {
    cancelled = true;
    stop();
  };
}

/** Before signing out: this phone must stop getting the old account's pushes. */
export async function unregisterPush(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const token = registered ?? localStorage.getItem(TOKEN_KEY);
    if (!token) return;
    registered = null;
    const { error } = await supabase.rpc('unregister_push_token', { p_token: token });
    if (error) console.warn('[push] token not removed', error.message);
    else localStorage.removeItem(TOKEN_KEY);
  } catch (e) {
    console.warn('[push] token not removed', e);
  }
}

const SAFE_URL = /^\/(report\/[0-9a-f-]{36}|notifications|map)$/;

/** Opens the right page when a notification is tapped, also when the tap started the app. */
export function listenForPushTaps(open: (url: string, notificationId: string | null) => void): () => void {
  if (Platform.OS === 'web') return () => {};
  let stop = () => {};
  let cancelled = false;
  void import('expo-notifications')
    .then(async (Notifications) => {
      const go = (response: { notification: { request: { content: { data?: unknown } } } } | null) => {
        const data = response?.notification.request.content.data as { url?: unknown; notificationId?: unknown } | undefined;
        if (typeof data?.url === 'string' && SAFE_URL.test(data.url)) open(data.url, typeof data.notificationId === 'string' ? data.notificationId : null);
      };
      const first = await Notifications.getLastNotificationResponseAsync();
      if (cancelled) return;
      if (first) {
        go(first);
        await Notifications.clearLastNotificationResponseAsync();
      }
      const sub = Notifications.addNotificationResponseReceivedListener(go);
      stop = () => sub.remove();
    })
    .catch((e) => console.warn('[push] tap listener not available', e));
  return () => {
    cancelled = true;
    stop();
  };
}
