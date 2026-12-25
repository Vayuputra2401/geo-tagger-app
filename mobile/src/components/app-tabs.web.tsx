// Browser preview only: the native tab bar has no real browser version.
import { Tabs } from 'expo-router/tabs';
import { fonts, useTheme } from '@/theme';

export function AppTabs() {
  const t = useTheme();
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarIcon: () => null, tabBarIconStyle: { display: 'none' }, tabBarActiveTintColor: t.emberText, tabBarInactiveTintColor: t.muted, tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 14 }, tabBarStyle: { backgroundColor: t.bg, borderTopColor: t.line } }}>
      <Tabs.Screen name="index" options={{ title: 'Camera' }} />
      <Tabs.Screen name="photos" options={{ title: 'Photos' }} />
      <Tabs.Screen name="areas" options={{ title: 'Areas' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
    </Tabs>
  );
}
