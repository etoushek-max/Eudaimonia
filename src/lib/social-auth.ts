// Sign in with Apple (native, iPhone) and Google (Supabase OAuth in a browser sheet; full redirect on web).
// Each returns an error message, or null when signed in (or, on web, when the page is redirecting).
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { tokensFromUrl } from './auth-url';
import { getSupabase } from './supabase';

/** Apple's button only exists on iPhone/iPad (and is built into Expo Go). */
export async function appleAvailable(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false;
  try {
    return await AppleAuthentication.isAvailableAsync();
  } catch {
    return false;
  }
}

export async function signInWithApple(): Promise<string | null> {
  const c = getSupabase();
  if (!c) return 'Accounts are not set up in this build.';
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });
    if (!credential.identityToken) return 'Apple didn’t return a sign-in. Please try again.';
    const { error } = await c.auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken });
    if (error) return error.message;
    // Apple shares the name only the first time, so keep it now.
    const given = credential.fullName?.givenName ?? '';
    const family = credential.fullName?.familyName ?? '';
    if (given || family) {
      await c.auth.updateUser({
        data: { full_name: `${given} ${family}`.trim(), given_name: given, family_name: family },
      });
    }
    return null;
  } catch (e) {
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return null;
    return e instanceof Error ? e.message : 'Apple sign-in didn’t work. Please try again.';
  }
}

export async function signInWithGoogle(): Promise<string | null> {
  const c = getSupabase();
  if (!c) return 'Accounts are not set up in this build.';

  // Web: go to Google and come back to this page; Supabase reads the session from the URL.
  if (Platform.OS === 'web') {
    const { error } = await c.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    return error ? error.message : null;
  }

  // Phones: Google in a browser sheet that returns to the app (exp://… in Expo Go, eudaimonia://… in builds).
  const redirectTo = Linking.createURL('auth-callback');
  const { data, error } = await c.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error || !data?.url) return error?.message ?? 'Couldn’t start Google sign-in.';
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return null; // closed by the user
  const tokens = tokensFromUrl(result.url);
  if (!tokens) return 'Google sign-in didn’t finish. Please try again.';
  if ('error' in tokens) return tokens.error;
  const { error: sessionError } = await c.auth.setSession(tokens);
  return sessionError ? sessionError.message : null;
}
