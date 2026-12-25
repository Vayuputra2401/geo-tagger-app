import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useColorScheme } from 'react-native';
import { StamperProvider } from '@/components/stamper';

export default function RootLayout() {
  return (
    <ThemeProvider value={useColorScheme() === 'dark' ? DarkTheme : DefaultTheme}>
      <StamperProvider>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Back' }} />
          <Stack.Screen name="photo/[id]" options={{ title: 'Photo', headerBackButtonDisplayMode: 'minimal' }} />
        </Stack>
      </StamperProvider>
    </ThemeProvider>
  );
}
