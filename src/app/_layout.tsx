import {
  Nunito_400Regular,
  Nunito_400Regular_Italic,
  Nunito_500Medium,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
} from '@expo-google-fonts/nunito';
import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { DialogHost } from '@/components/dialog';
import { Welcome } from '@/components/welcome';
import { BodyFont, Colors } from '@/constants/theme';
import { hasAgreed } from '@/lib/consent';
import { StoreProvider, useStore } from '@/state/store';

SplashScreen.preventAutoHideAsync();

const navTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: Colors.light.background,
    card: Colors.light.background,
    text: Colors.light.text,
    primary: Colors.light.accent,
    border: Colors.light.border,
  },
};

export default function TabLayout() {
  // One family, several weights, so `fontWeight` picks the right face on every platform.
  const [loaded, error] = useFonts([
    {
      fontFamily: BodyFont,
      fontDefinitions: [
        { path: Nunito_400Regular, weight: 400 },
        { path: Nunito_400Regular_Italic, weight: 400, style: 'italic' },
        { path: Nunito_500Medium, weight: 500 },
        { path: Nunito_600SemiBold, weight: 600 },
        { path: Nunito_700Bold, weight: 700 },
        { path: Nunito_800ExtraBold, weight: 800 },
      ],
    },
  ]);

  // The splash screen stays up until fonts are ready; AnimatedSplashOverlay hides it.
  if (!loaded && !error) return null;

  return (
    <ThemeProvider value={navTheme}>
      <StoreProvider>
        <AnimatedSplashOverlay />
        <Main />
        <DialogHost />
      </StoreProvider>
    </ThemeProvider>
  );
}

/** First run (or new terms): the welcome screen. After agreeing: the tabs, with Settings pushed on top. */
function Main() {
  const { data, loaded } = useStore();
  if (!loaded) return null;
  if (!hasAgreed(data.consent)) return <Welcome />;
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: Colors.light.background },
        headerTintColor: Colors.light.accent,
        headerTitleStyle: { fontFamily: BodyFont, fontWeight: '800', color: Colors.light.text },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: Colors.light.background },
      }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      <Stack.Screen name="zoom" options={{ title: 'Zoom in' }} />
    </Stack>
  );
}
