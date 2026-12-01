import { Tabs } from 'expo-router/js-tabs';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabGlyph } from '@/earthcare/components/design';
import { useI18n } from '@/i18n';
import { colors } from '@/ui/theme';

// Bottom bar: icons only, the active one in a green gradient circle.
// Titles stay as accessibility labels.
export default function TabsLayout() {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        tabBarShowLabel: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        headerTitleStyle: { color: colors.text },
        tabBarStyle: {
          height: 72 + insets.bottom,
          paddingTop: 10,
          paddingBottom: Math.max(insets.bottom, 10),
          backgroundColor: '#FFFFFF',
          borderTopWidth: 0,
          borderTopLeftRadius: 26,
          borderTopRightRadius: 26,
          ...(Platform.OS === 'web'
            ? ({ boxShadow: '0 -4px 18px rgba(15, 80, 55, 0.10)' } as object)
            : { shadowColor: '#0f5037', shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: -3 }, elevation: 12 }),
        },
        tabBarItemStyle: { alignItems: 'center', justifyContent: 'center' },
      }}>
      <Tabs.Screen
        name="map"
        options={{
          title: t('tabs.map'),
          headerShown: false,
          tabBarIcon: ({ focused }) => <TabGlyph name={focused ? 'location' : 'location-outline'} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="leaderboard"
        options={{
          title: t('tabs.leaderboard'),
          tabBarIcon: ({ focused }) => <TabGlyph name={focused ? 'trophy' : 'trophy-outline'} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="ecopuan"
        options={{
          title: t('tabs.ecopuan'),
          headerShown: false,
          tabBarIcon: ({ focused }) => <TabGlyph name={focused ? 'home' : 'home-outline'} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="myworld"
        options={{
          title: t('tabs.myworld'),
          headerShown: false,
          tabBarIcon: ({ focused }) => <TabGlyph name={focused ? 'leaf' : 'leaf-outline'} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('tabs.profile'),
          tabBarIcon: ({ focused }) => <TabGlyph name={focused ? 'person' : 'person-outline'} focused={focused} />,
        }}
      />
    </Tabs>
  );
}
