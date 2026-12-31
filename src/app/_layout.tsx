import {
  Nunito_400Regular,
  Nunito_400Regular_Italic,
  Nunito_500Medium,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_800ExtraBold_Italic,
} from '@expo-google-fonts/nunito';
import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { ActivityIndicator, View } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { DialogHost } from '@/components/dialog';
import { SignIn } from '@/components/sign-in';
import { Welcome } from '@/components/welcome';
import { BodyFont, Colors } from '@/constants/theme';
import { hasAgreed } from '@/lib/consent';
import { isSetupComplete } from '@/lib/setup';
import { AccountabilityProvider } from '@/state/accountability';
import { AuthProvider, useAuth } from '@/state/auth';
import { ReminderProvider } from '@/state/reminders';
import { StoreProvider, useStore } from '@/state/store';
import { SyncBridge, useSyncStatus } from '@/state/sync';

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
        { path: Nunito_800ExtraBold_Italic, weight: 800, style: 'italic' },
      ],
    },
  ]);

  // The splash screen stays up until fonts are ready; AnimatedSplashOverlay hides it.
  if (!loaded && !error) return null;

  return (
    <ThemeProvider value={navTheme}>
      <AuthProvider>
        <StoreProvider>
          <SyncBridge />
          <AccountabilityProvider>
            <ReminderProvider>
              <AnimatedSplashOverlay />
              <Main />
              <DialogHost />
            </ReminderProvider>
          </AccountabilityProvider>
        </StoreProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

/**
 * First run (or new terms): the welcome screen. Then onboarding (life map, make it yours, sign in when
 * accounts are on, first session) until setup is done; after that the tabs, with Settings pushed on top.
 */
function Main() {
  const { data, loaded } = useStore();
  const auth = useAuth();
  const sync = useSyncStatus();
  if (!loaded || !auth.ready) return null;
  if (!hasAgreed(data.consent)) return <Welcome />;
  // New people sign in during onboarding (after Theo's intro). Someone signed out after setup signs in here.
  if (auth.enabled && !auth.session && isSetupComplete(data)) return <SignIn returning />;
  if (auth.session && (sync === 'off' || sync === 'loading')) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.light.background }}>
        <ActivityIndicator color={Colors.light.accent} accessibilityLabel="Loading your account" />
      </View>
    );
  }
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: Colors.light.background },
        headerTintColor: Colors.light.accent,
        headerTitleStyle: { fontFamily: BodyFont, fontWeight: '800', color: Colors.light.text },
        headerShadowVisible: false,
        // Just the back arrow, never the previous screen's name (which would read "(tabs)").
        headerBackButtonDisplayMode: 'minimal',
        headerBackTitle: '',
        contentStyle: { backgroundColor: Colors.light.background },
      }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      <Stack.Screen name="zoom" options={{ title: 'Zoom in' }} />
      <Stack.Screen name="week" options={{ title: 'Calendar' }} />
      <Stack.Screen name="area" options={{ title: 'Progress' }} />
      <Stack.Screen name="coach" options={{ headerShown: false }} />
    </Stack>
  );
}
