// Root layout: wraps the whole app in its providers (language, sign-in, live EcoPuan)
// and declares every screen outside the bottom tab bar.

import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { MysteryDropAlerts } from '@/earthcare/drop-alerts';
import { NotificationsProvider } from '@/earthcare/notifications-live';
import { EcPointsRoot } from '@/earthcare/points-context';
import { WhatsNewPrompt } from '@/earthcare/whats-new';
import { WalkTracker } from '@/earthcare/walk';
import { I18nProvider, useI18n } from '@/i18n';
import { isConfigured } from '@/lib/config';
import { AuthProvider, useAuth } from '@/providers/auth';
import { EmptyView } from '@/ui/components';
import { useAppearance } from '@/ui/mode';
import { colors } from '@/ui/theme';
import { themedLayout } from '@/ui/themed-screen';

// Keep the splash screen up until we know whether someone is signed in.
SplashScreen.preventAutoHideAsync().catch(() => {});

function Navigation() {
  'use no memo'; // reads the colours again after an appearance change
  useAppearance();
  const { t } = useI18n();
  const { ready } = useAuth();

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  // Missing Supabase URL/key in .env -> show a clear message instead of a broken app.
  if (!isConfigured) return <EmptyView icon="cloud-offline-outline" text={t('err.notConfigured')} />;
  if (!ready) return null;

  return (
    <Stack
      screenLayout={themedLayout('(tabs)')}
      screenOptions={{
        headerTintColor: colors.primaryDark,
        headerTitleStyle: { color: colors.text },
        headerStyle: { backgroundColor: colors.background },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: colors.background },
      }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="explore" options={{ headerShown: false }} />
      <Stack.Screen name="report/new" options={{ title: t('new.title'), presentation: 'modal' }} />
      <Stack.Screen name="report/[id]" options={{ title: t('detail.title') }} />
      <Stack.Screen name="auth/sign-in" options={{ title: t('common.signIn'), presentation: 'modal' }} />
      <Stack.Screen name="auth/sign-up" options={{ title: t('common.signUp'), presentation: 'modal' }} />
      <Stack.Screen name="moderation" options={{ title: t('mod.title') }} />
      <Stack.Screen name="municipality" options={{ title: t('panel.title') }} />
      <Stack.Screen name="notifications" options={{ headerShown: false }} />
      <Stack.Screen name="whats-new" options={{ headerShown: false }} />
      <Stack.Screen name="points/[userId]" options={{ title: t('panel.sectionPoints') }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <I18nProvider>
        <AuthProvider>
          <EcPointsRoot>
            <NotificationsProvider>
              <StatusBar style="dark" />
              <MysteryDropAlerts />
              <WalkTracker />
              <Navigation />
              <WhatsNewPrompt />
            </NotificationsProvider>
          </EcPointsRoot>
        </AuthProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}
