import { Stack } from 'expo-router';
import { useTheme } from '@/theme';
import { wordmark } from './ui';

/** One tab's screen with its title bar. */
export function TabStack({ title }: { title: string }) {
  const t = useTheme();
  return (
    <Stack screenOptions={{ headerStyle: { backgroundColor: t.bg }, headerShadowVisible: false, headerTitleAlign: 'left', contentStyle: { backgroundColor: t.bg } }}>
      <Stack.Screen name="index" options={{ title, headerTitle: wordmark(title) }} />
    </Stack>
  );
}
