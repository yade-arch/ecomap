import { Tabs } from 'expo-router/js-tabs';
import { Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabGlyph } from '@/earthcare/components/design';
import { useI18n } from '@/i18n';
import { paper, useAppearance } from '@/ui/mode';
import { colors } from '@/ui/theme';
import { themedLayout } from '@/ui/themed-screen';

// Bottom bar (reference board): icons only, the active one in a green gradient circle.
// Titles stay as accessibility labels.
export default function TabsLayout() {
  'use no memo'; // reads the colours again after an appearance change
  const mode = useAppearance();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  // My World brings its own sidebar on wide screens (same rule as MyWorldScreen)
  const worldWide = window.width >= 1000 && window.width / window.height > 1.15;
  const bar = {
    height: 72 + insets.bottom,
    paddingTop: 10,
    paddingBottom: Math.max(insets.bottom, 10),
    backgroundColor: paper,
    borderTopWidth: 0,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    ...(Platform.OS === 'web'
      ? ({ boxShadow: '0 -4px 18px rgba(15, 80, 55, 0.10)' } as object)
      : { shadowColor: '#0f5037', shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: -3 }, elevation: 12 }),
  };
  return (
    <Tabs
      screenLayout={themedLayout('ecopuan')}
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarStyle: bar,
        tabBarItemStyle: { alignItems: 'center', justifyContent: 'center' },
        sceneStyle: { backgroundColor: colors.surface },
      }}>
      <Tabs.Screen name="ecopuan" options={{ title: t('tabs.ecopuan'), tabBarIcon: ({ focused }) => <TabGlyph key={mode} name={focused ? 'home' : 'home-outline'} focused={focused} /> }} />
      <Tabs.Screen
        name="myworld"
        options={{
          title: t('tabs.myworld'),
          tabBarIcon: ({ focused }) => <TabGlyph key={mode} name={focused ? 'earth' : 'earth-outline'} focused={focused} />,
          tabBarStyle: worldWide ? { display: 'none' } : bar,
        }}
      />
      <Tabs.Screen name="map" options={{ title: t('tabs.map'), tabBarIcon: ({ focused }) => <TabGlyph key={mode} name={focused ? 'location' : 'location-outline'} focused={focused} /> }} />
      <Tabs.Screen name="leaderboard" options={{ title: t('tabs.leaderboard'), tabBarIcon: ({ focused }) => <TabGlyph key={mode} name={focused ? 'stats-chart' : 'stats-chart-outline'} focused={focused} /> }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile'), tabBarIcon: ({ focused }) => <TabGlyph key={mode} name={focused ? 'person' : 'person-outline'} focused={focused} /> }} />
    </Tabs>
  );
}
