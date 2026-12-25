import { Geist_400Regular } from '@expo-google-fonts/geist/400Regular';
import { Geist_500Medium } from '@expo-google-fonts/geist/500Medium';
import { InstrumentSerif_400Regular } from '@expo-google-fonts/instrument-serif/400Regular';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StamperProvider } from '@/components/stamper';
import { cobalt, fonts, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const t = useTheme();
  const [loaded, error] = useFonts({
    InstrumentSerif: InstrumentSerif_400Regular, Geist: Geist_400Regular, GeistMedium: Geist_500Medium
  });
  const ready = loaded || !!error; // without the fonts the app still works, in the system font
  useEffect(() => { if (ready) SplashScreen.hideAsync(); }, [ready]);
  if (!ready) return null;

  const base = t.dark ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider value={{ ...base, colors: { ...base.colors, primary: t.accent, background: t.bg, card: t.bg, text: t.text, border: t.line, notification: cobalt } }}>
      <StamperProvider>
        <Stack screenOptions={{ headerStyle: { backgroundColor: t.bg }, headerShadowVisible: false, headerTintColor: t.text, headerTitleStyle: { fontFamily: fonts.display, fontSize: 26 }, headerBackButtonDisplayMode: 'minimal', headerTitleAlign: 'left', contentStyle: { backgroundColor: t.bg } }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Back' }} />
          <Stack.Screen name="photo/[id]" options={{ title: 'Photo' }} />
          <Stack.Screen name="area/[id]" options={{ title: 'Area' }} />
        </Stack>
      </StamperProvider>
    </ThemeProvider>
  );
}
