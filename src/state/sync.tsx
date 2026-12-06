// Keeps the signed-in user's account in step with this device.
// At sign-in (and each app start) it fetches the account, merges it with this device (src/lib/sync.ts),
// then saves each change a moment after it happens. Offline: changes wait here and are retried.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useRef, useSyncExternalStore } from 'react';

import { getSupabase } from '@/lib/supabase';
import {
  appDataToRows,
  diff,
  emptyTables,
  isEmptyChanges,
  normalize,
  reconcile,
  rowsToAppData,
  TABLES,
  type Changes,
  type Row,
  type Tables,
} from '@/lib/sync';
import { useAuth } from '@/state/auth';
import { useStore } from '@/state/store';

export type SyncStatus = 'off' | 'loading' | 'saving' | 'saved' | 'offline';

const SAVE_DELAY_MS = 1500;
const RETRY_MS = 30_000;
const PAGE = 1000;
const CHUNK = 300;

// Status, readable from any screen.
let status: SyncStatus = 'off';
const listeners = new Set<() => void>();
function setStatus(s: SyncStatus) {
  if (s === status) return;
  status = s;
  listeners.forEach((l) => l());
}
export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => status,
    () => status,
  );
}

/** What this device last saved to the account, per user. */
const snapshotKey = (userId: string) => `eudaimonia:synced:${userId}`;

// The running bridge's controls, for sign-out.
let controls: { flush: () => Promise<boolean>; stop: () => void } | null = null;

/** Save anything waiting. True if the account is up to date. */
export async function flushSync(): Promise<boolean> {
  return controls ? controls.flush() : true;
}

/** Before signing out: stop syncing (so clearing this device never deletes the account) and forget this device. */
export async function stopSyncForSignOut(userId: string): Promise<void> {
  controls?.stop();
  await AsyncStorage.removeItem(snapshotKey(userId));
}

async function pullAll(c: SupabaseClient, userId: string): Promise<Tables> {
  const out = emptyTables();
  for (const table of TABLES) {
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await c
        .from(table)
        .select('*')
        .eq('user_id', userId)
        .order('key')
        .range(from, from + PAGE - 1);
      if (error) throw error;
      for (const r of data as Row[]) out[table][r.key] = r;
      if (data.length < PAGE) break;
    }
  }
  return out;
}

async function pushChanges(c: SupabaseClient, userId: string, changes: Changes): Promise<void> {
  for (const table of TABLES) {
    const keys = changes.deletes[table] ?? [];
    for (let i = 0; i < keys.length; i += CHUNK) {
      const { error } = await c.from(table).delete().eq('user_id', userId).in('key', keys.slice(i, i + CHUNK));
      if (error) throw error;
    }
    const now = new Date().toISOString();
    const rows = (changes.upserts[table] ?? []).map((r) => ({ ...r, user_id: userId, updated_at: now }));
    for (let i = 0; i < rows.length; i += CHUNK) {
      const { error } = await c.from(table).upsert(rows.slice(i, i + CHUNK), { onConflict: 'user_id,key' });
      if (error) throw error;
    }
  }
}

/** Mount once, inside AuthProvider and StoreProvider. Renders nothing. */
export function SyncBridge() {
  const { session } = useAuth();
  const { data, loaded, replaceData } = useStore();
  const userId = session?.user.id ?? null;

  const dataRef = useRef(data);
  /** What we believe the account holds right now (null until the first merge). */
  const synced = useRef<Tables | null>(null);
  const active = useRef(false);
  const chain = useRef<Promise<boolean>>(Promise.resolve(true));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleRef = useRef<(() => void) | null>(null);

  // Each change: remember it, and save it shortly after.
  useEffect(() => {
    dataRef.current = data;
    if (active.current) scheduleRef.current?.();
  }, [data]);

  // Sign-in / app start: fetch, merge, save the merge.
  useEffect(() => {
    const c = getSupabase();
    synced.current = null;
    active.current = false;
    if (!userId || !loaded || !c) {
      setStatus(userId ? 'loading' : 'off');
      return;
    }
    let cancelled = false;
    let retry: ReturnType<typeof setTimeout> | null = null;

    const schedule = (delay: number) => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), delay);
    };

    const flush = (): Promise<boolean> => {
      chain.current = chain.current.then(async () => {
        if (!active.current || !synced.current) return false;
        const next = appDataToRows(dataRef.current);
        const changes = diff(synced.current, next);
        if (isEmptyChanges(changes)) {
          setStatus('saved');
          return true;
        }
        setStatus('saving');
        try {
          await pushChanges(c, userId, changes);
          if (!active.current) return false;
          synced.current = next;
          await AsyncStorage.setItem(snapshotKey(userId), JSON.stringify(next));
          setStatus('saved');
          return true;
        } catch (e) {
          console.warn('Could not save to your account', e);
          if (active.current) {
            setStatus('offline');
            schedule(RETRY_MS);
          }
          return false;
        }
      });
      return chain.current;
    };

    const start = async () => {
      setStatus('loading');
      try {
        const saved = await AsyncStorage.getItem(snapshotKey(userId));
        const prior = saved ? (JSON.parse(saved) as Tables) : null;
        const cloud = normalize(await pullAll(c, userId));
        if (cancelled) return;
        // Read this device's data only now, right before replacing it, so no edit is lost.
        const merged = reconcile(cloud, appDataToRows(dataRef.current), prior);
        const next = rowsToAppData(merged);
        dataRef.current = next;
        replaceData(next);
        synced.current = cloud;
        active.current = true;
        await flush();
      } catch (e) {
        console.warn('Could not load your account', e);
        if (cancelled) return;
        setStatus('offline');
        retry = setTimeout(() => void start(), RETRY_MS);
      }
    };

    controls = {
      flush,
      stop: () => {
        active.current = false;
        cancelled = true;
        if (timer.current) clearTimeout(timer.current);
        if (retry) clearTimeout(retry);
      },
    };
    void start();

    // Expose a scheduler for the data effect below.
    scheduleRef.current = () => schedule(SAVE_DELAY_MS);

    return () => {
      cancelled = true;
      active.current = false;
      if (timer.current) clearTimeout(timer.current);
      if (retry) clearTimeout(retry);
      scheduleRef.current = null;
      controls = null;
    };
  }, [userId, loaded, replaceData]);

  return null;
}
