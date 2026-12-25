import { Stack } from 'expo-router';
import { fonts, useTheme } from '@/theme';

/** One tab's screen with its title bar. */
export function TabStack({ title }: { title: string }) {
  const t = useTheme();
  return (
    <Stack screenOptions={{ headerStyle: { backgroundColor: t.bg }, headerTitleStyle: { fontFamily: fonts.display, fontSize: 28, color: t.text }, headerShadowVisible: false, headerTitleAlign: 'left', contentStyle: { backgroundColor: t.bg } }}>
      <Stack.Screen name="index" options={{ title }} />
    </Stack>
  );
}
