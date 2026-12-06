// Who is signed in. Sign-in is by a 6-digit code sent to their email (no passwords).
import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { cloudEnabled, getSupabase } from '@/lib/supabase';

interface Auth {
  /** False when this build has no Supabase project: no accounts, data stays on the device. */
  enabled: boolean;
  /** True once we know whether someone is signed in. */
  ready: boolean;
  session: Session | null;
  /** Sends a sign-in code. Returns an error message, or null when sent. */
  sendCode: (email: string) => Promise<string | null>;
  /** Checks the code. Returns an error message, or null when signed in. */
  verifyCode: (email: string, code: string) => Promise<string | null>;
  /** Email + password (until we have our own email sender). Error message, or null when signed in. */
  passwordSignIn: (email: string, password: string, create: boolean) => Promise<string | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<Auth | null>(null);

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD = 8;

/**
 * How people sign in. 'password' for now: Supabase only lets us send our own code emails once we have
 * our own email sender (custom SMTP), which needs a domain. Set EXPO_PUBLIC_AUTH_MODE=code then.
 */
export const AUTH_MODE: 'password' | 'code' = process.env.EXPO_PUBLIC_AUTH_MODE === 'code' ? 'code' : 'password';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!cloudEnabled);

  useEffect(() => {
    const c = getSupabase();
    if (!c) return; // no accounts: `ready` started true
    c.auth
      .getSession()
      .then(({ data }) => setSession(data.session))
      .finally(() => setReady(true));
    const { data } = c.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const value = useMemo<Auth>(
    () => ({
      enabled: cloudEnabled,
      ready,
      session,
      sendCode: async (email) => {
        const c = getSupabase();
        const address = email.trim().toLowerCase();
        if (!c) return 'Accounts are not set up in this build.';
        if (!EMAIL.test(address)) return 'That doesn’t look like an email address.';
        const { error } = await c.auth.signInWithOtp({ email: address, options: { shouldCreateUser: true } });
        return error ? friendly(error.message) : null;
      },
      verifyCode: async (email, code) => {
        const c = getSupabase();
        if (!c) return 'Accounts are not set up in this build.';
        const token = code.replace(/\D/g, '');
        if (token.length < 6) return 'Enter the code from the email.';
        const { error } = await c.auth.verifyOtp({ email: email.trim().toLowerCase(), token, type: 'email' });
        return error ? friendly(error.message) : null;
      },
      passwordSignIn: async (email, password, create) => {
        const c = getSupabase();
        const address = email.trim().toLowerCase();
        if (!c) return 'Accounts are not set up in this build.';
        if (!EMAIL.test(address)) return 'That doesn’t look like an email address.';
        if (password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters for your password.`;
        if (create) {
          const { data, error } = await c.auth.signUp({ email: address, password });
          if (error) return friendly(error.message);
          // With "Confirm email" on in Supabase, there's no session until they click the email.
          return data.session ? null : 'Account created. Check your email to confirm it, then sign in.';
        }
        const { error } = await c.auth.signInWithPassword({ email: address, password });
        return error ? friendly(error.message) : null;
      },
      signOut: async () => {
        await getSupabase()?.auth.signOut();
      },
    }),
    [ready, session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function friendly(message: string): string {
  if (/rate limit|security purposes|seconds/i.test(message)) return 'Please wait a minute before asking for another code.';
  if (/invalid login credentials/i.test(message)) return 'That email and password don’t match. New here? Tap “Create an account”.';
  if (/already registered|already exists/i.test(message)) return 'There’s already an account with that email. Sign in instead.';
  if (/expired|invalid/i.test(message)) return 'That code didn’t work or has expired. Check it, or ask for a new one.';
  if (/fetch|network/i.test(message)) return 'Couldn’t reach the server. Check your connection and try again.';
  return message;
}

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside AuthProvider');
  return auth;
}
