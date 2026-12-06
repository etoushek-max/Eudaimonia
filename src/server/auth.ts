// Server side: who is calling our API routes. With a Supabase project set, every AI route requires a
// signed-in user (so strangers can't spend our AI budget). Without one (local prototype), routes stay open.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL ?? process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

let client: SupabaseClient | null = null;
function supabase(): SupabaseClient | null {
  if (!url || !key) return null;
  client ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  return client;
}

/** The caller's user id, null when accounts are off, or a 401 response to return as-is. */
export async function requireUser(request: Request): Promise<{ userId: string | null } | Response> {
  const c = supabase();
  if (!c) return { userId: null };
  const header = request.headers.get('authorization') ?? '';
  const token = /^Bearer\s+(\S+)$/i.exec(header)?.[1];
  const unauthorized = () => Response.json({ error: 'Please sign in again.' }, { status: 401 });
  if (!token) return unauthorized();
  try {
    // Verifies the token's signature (against the project's published keys when it uses asymmetric keys).
    const { data, error } = await c.auth.getClaims(token);
    const sub = data?.claims?.sub;
    if (error || typeof sub !== 'string') return unauthorized();
    return { userId: sub };
  } catch {
    return unauthorized();
  }
}
