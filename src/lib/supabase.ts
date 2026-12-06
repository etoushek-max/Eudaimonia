// The app's Supabase client (accounts + cloud copy of the user's data).
// Only the URL and the *publishable* key live in the app; row-level security keeps each user's rows private.
// If they aren't set (local prototype), the app runs without accounts, as before.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** True when this build is connected to a Supabase project. */
export const cloudEnabled = Boolean(url && key);

let client: SupabaseClient | null = null;

/** The shared client, or null without a Supabase project (or while rendering on the server). */
export function getSupabase(): SupabaseClient | null {
  if (!cloudEnabled) return null;
  if (Platform.OS === 'web' && typeof window === 'undefined') return null;
  if (!client) {
    client = createClient(url!, key!, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        // Web: Google sign-in returns to the page with the session in the URL. Phones handle it themselves.
        detectSessionInUrl: Platform.OS === 'web',
      },
    });
    // Phones: refresh the session only while the app is open.
    if (Platform.OS !== 'web') {
      const c = client;
      AppState.addEventListener('change', (state) => {
        if (state === 'active') c.auth.startAutoRefresh();
        else c.auth.stopAutoRefresh();
      });
    }
  }
  return client;
}

/** Authorization header for our own API routes, so the server knows who is asking. */
export async function authHeader(): Promise<Record<string, string>> {
  const c = getSupabase();
  if (!c) return {};
  const { data } = await c.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}
