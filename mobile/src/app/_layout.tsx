import { Geist_400Regular } from '@expo-google-fonts/geist/400Regular';
import { Geist_500Medium } from '@expo-google-fonts/geist/500Medium';
import { GeistMono_400Regular } from '@expo-google-fonts/geist-mono/400Regular';
import { GeistMono_500Medium } from '@expo-google-fonts/geist-mono/500Medium';
import { InstrumentSerif_400Regular } from '@expo-google-fonts/instrument-serif/400Regular';
import { InstrumentSerif_400Regular_Italic } from '@expo-google-fonts/instrument-serif/400Regular_Italic';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StamperProvider } from '@/components/stamper';
import { wordmark } from '@/components/ui';
import { ember, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const t = useTheme();
  const [loaded, error] = useFonts({
    InstrumentSerif: InstrumentSerif_400Regular, InstrumentSerifItalic: InstrumentSerif_400Regular_Italic,
    Geist: Geist_400Regular, GeistMedium: Geist_500Medium, GeistMono: GeistMono_400Regular, GeistMonoMedium: GeistMono_500Medium
  });
  const ready = loaded || !!error; // without the fonts the app still works, in the system font
  useEffect(() => { if (ready) SplashScreen.hideAsync(); }, [ready]);
  if (!ready) return null;

  const base = t.dark ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider value={{ ...base, colors: { ...base.colors, primary: t.emberText, background: t.bg, card: t.bg, text: t.text, border: t.line, notification: ember } }}>
      <StamperProvider>
        <Stack screenOptions={{ headerStyle: { backgroundColor: t.bg }, headerShadowVisible: false, headerTintColor: t.text, headerTitleAlign: 'left', contentStyle: { backgroundColor: t.bg } }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Back' }} />
          <Stack.Screen name="photo/[id]" options={{ title: 'Photo', headerTitle: wordmark('Photo'), headerBackButtonDisplayMode: 'minimal' }} />
        </Stack>
      </StamperProvider>
    </ThemeProvider>
  );
}
