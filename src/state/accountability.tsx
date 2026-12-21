// The accountability partner, on the phone: its settings (kept on the server, which does the
// nudging), this phone's push token, and the Done / Later / Skip buttons on its nudges.
// Needs an account: the server can only check in on someone it knows.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { getPushToken, notificationsSupported, onCommitmentAction, requestNotifications } from '@/lib/notifications';
import { authHeader, cloudEnabled } from '@/lib/supabase';
import { useAuth } from '@/state/auth';
import { useStore } from '@/state/store';

export type ConsentStatus = 'off' | 'pending' | 'active' | 'stopped';

export interface AccountabilitySettings {
  /** Whether the server has a phone number for texts at all. */
  smsAvailable: boolean;
  enabled: boolean;
  timezone: string | null;
  smsPhone: string | null;
  smsStatus: ConsentStatus;
  buddyName: string | null;
  buddyPhone: string | null;
  buddyStatus: ConsentStatus;
  buddyAfterMisses: number;
  buddySharesHabit: boolean;
}

export interface AccountabilityPatch {
  enabled?: boolean;
  timezone?: string;
  smsPhone?: string | null;
  buddyName?: string | null;
  buddyPhone?: string | null;
  buddyAfterMisses?: number;
  buddySharesHabit?: boolean;
  resendInvite?: 'sms' | 'buddy';
}

interface Accountability {
  /** Signed in, on a phone, with a server that has accounts. */
  available: boolean;
  settings: AccountabilitySettings | null;
  /** On, and this phone can get its nudges (so local habit nudges step aside). */
  active: boolean;
  /** Save a change. Returns an error message to show, or null. */
  save: (patch: AccountabilityPatch) => Promise<string | null>;
  refresh: () => void;
  /** Ask the server to push to this account's phones. Returns a line to show. */
  testPush: () => Promise<string>;
}

const Ctx = createContext<Accountability | null>(null);

const timeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
};

async function call(method: 'GET' | 'POST', body?: unknown): Promise<{ data?: AccountabilitySettings & { ok?: boolean }; error?: string }> {
  try {
    const res = await fetch('/api/accountability', {
      method,
      headers: { 'Content-Type': 'application/json', ...(await authHeader()) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    return res.ok ? { data: json } : { error: (json as { error?: string }).error ?? `HTTP ${res.status}` };
  } catch {
    return { error: 'No connection. Try again in a moment.' };
  }
}

export function AccountabilityProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const { setStatus, togglePlanItem, data } = useStore();
  const available = cloudEnabled && notificationsSupported && Platform.OS !== 'web' && Boolean(session);
  const [settings, setSettings] = useState<AccountabilitySettings | null>(null);
  const [tokenOk, setTokenOk] = useState(false);
  const [wake, setWake] = useState(0);
  const plan = useRef(data.plan);
  useEffect(() => {
    plan.current = data.plan;
  }, [data.plan]);

  // Load settings once signed in; keep their time zone current (travel, daylight saving).
  useEffect(() => {
    if (!available) return;
    let live = true;
    call('GET').then(async ({ data: s }) => {
      if (!live || !s) return;
      setSettings(s);
      if (s.enabled && s.timezone !== timeZone()) {
        const r = await call('POST', { action: 'settings', patch: { timezone: timeZone() } });
        if (live && r.data) setSettings(r.data);
      }
    });
    return () => {
      live = false;
    };
  }, [available, session?.user.id, wake]);

  // While it's on, make sure the server can reach this phone.
  useEffect(() => {
    if (!available || !settings?.enabled) return;
    let live = true;
    getPushToken().then(async (token) => {
      if (!token) return;
      const r = await call('POST', { action: 'token', token, platform: Platform.OS });
      if (live) setTokenOk(!r.error);
    });
    return () => {
      live = false;
    };
  }, [available, settings?.enabled]);

  // Done / Later / Skip on a nudge: log it here (it syncs), and tell the server to stop the ladder now.
  useEffect(
    () =>
      onCommitmentAction(async (a) => {
        if (a.kind === 'habit' && a.reply !== 'later') setStatus(a.id, a.reply === 'done' ? 'done' : 'missed', a.date || undefined);
        if (a.kind === 'plan' && a.reply === 'done' && plan.current.find((p) => p.id === a.id && !p.done)) togglePlanItem(a.id);
        await call('POST', { action: 'respond', commitment: a.commitment, reply: a.reply });
      }),
    [setStatus, togglePlanItem],
  );

  const save = useCallback(
    async (patch: AccountabilityPatch) => {
      if (patch.enabled) {
        if (!(await requestNotifications().catch(() => false)))
          return 'To get nudges, allow notifications for Eudaimonia in your phone’s Settings.';
        patch = { ...patch, timezone: timeZone() };
      }
      const r = await call('POST', { action: 'settings', patch });
      if (r.data) setSettings(r.data);
      return r.error ?? null;
    },
    [],
  );

  const refresh = useCallback(() => setWake((w) => w + 1), []);

  const testPush = useCallback(async () => {
    // Register this phone first, in case it hasn't been yet.
    const token = await getPushToken();
    if (!token) return 'This phone can’t get push notifications yet: allow notifications, and use the App Store / TestFlight build (not Expo Go).';
    await call('POST', { action: 'token', token, platform: Platform.OS });
    setTokenOk(true);
    try {
      const res = await fetch('/api/accountability', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await authHeader()) },
        body: JSON.stringify({ action: 'testpush' }),
      });
      const r = (await res.json().catch(() => ({}))) as { devices?: number; ok?: boolean; error?: string };
      if (!res.ok) return r.error ?? 'The server couldn’t send it.';
      return r.ok ? `Sent to ${r.devices} device${r.devices === 1 ? '' : 's'}. It should arrive in a few seconds.` : 'Expo didn’t accept the push. Check the push credentials (see docs/accountability.md).';
    } catch {
      return 'No connection. Try again in a moment.';
    }
  }, []);

  const value = useMemo(
    () => ({
      available,
      settings: available ? settings : null,
      active: available && Boolean(settings?.enabled) && tokenOk,
      save,
      refresh,
      testPush,
    }),
    [available, settings, tokenOk, save, refresh, testPush],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAccountability(): Accountability {
  const a = useContext(Ctx);
  if (!a) throw new Error('useAccountability must be used inside AccountabilityProvider');
  return a;
}
