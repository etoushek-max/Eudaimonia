// Server-only: a Supabase client with the project's SECRET key, for work no single user's session can
// do (the accountability loop reads every user who turned it on; SMS replies arrive with no session).
// Never import this from app code, and never put SUPABASE_SECRET_KEY in an EXPO_PUBLIC_ variable.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL ?? process.env.EXPO_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;

let client: SupabaseClient | null = null;

export function admin(): SupabaseClient | null {
  if (!url || !secret) return null;
  client ??= createClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return client;
}
