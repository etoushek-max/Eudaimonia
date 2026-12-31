// Keeps the phone's scheduled reminders in step with the app: whenever habits, the plan, the log or
// the settings change (and each time the app opens), the next 7 days are re-planned. Once a day, or
// when habits or the plan change, the coach rewrites the words and picks its own touchpoints.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { dateKey, dayOf } from '@/lib/dates';
import {
  cancelReminders,
  notificationsSupported,
  requestNotifications,
  scheduleReminders,
  useReminderTaps,
} from '@/lib/notifications';
import { buildBrief } from '@/lib/reminder-brief';
import {
  DEFAULT_REMINDERS,
  linesKey,
  parseReminderLines,
  planReminders,
  type ReminderLines,
  type ReminderSettings,
} from '@/lib/reminders';
import { authHeader } from '@/lib/supabase';
import { useAccountability } from '@/state/accountability';
import { useStore } from '@/state/store';

const LINES_KEY = 'eudaimonia:reminder-lines';
/** Days they wrote to Theo (on this phone), so a chat counts as checking in. */
const TALKED_KEY = 'eudaimonia:talked-days';
/** Don't ask the coach again within this long after a failed attempt. */
const RETRY_MS = 10 * 60 * 1000;

interface Reminders {
  supported: boolean;
  settings: ReminderSettings;
  /** The coach's latest words and touchpoints (for "why" in Settings). */
  lines: ReminderLines | null;
  /** How many reminders are scheduled on this phone right now. */
  scheduled: number;
  /** Ask the phone for permission and turn reminders on. False if they said no. */
  /** Ask the phone for permission and turn reminders on (with any other changes). False if they said no. */
  enable: (patch?: Partial<ReminderSettings>) => Promise<boolean>;
  update: (patch: Partial<ReminderSettings>) => void;
  /** They wrote to Theo today: no evening check-in needed, and no back-off. */
  markTalked: () => void;
}

const ReminderContext = createContext<Reminders | null>(null);

export function ReminderProvider({ children }: { children: ReactNode }) {
  const { data, loaded, setReminders } = useStore();
  const { active: serverNudges } = useAccountability();
  const settings = data.reminders ?? DEFAULT_REMINDERS;
  const [lines, setLines] = useState<ReminderLines | null>(null);
  const [scheduled, setScheduled] = useState(0);
  const [wake, setWake] = useState(0);
  const lastTry = useRef(0);
  const writing = useRef(false);
  const [talked, setTalked] = useState<string[]>([]);

  useReminderTaps(loaded);

  // Saved lines from earlier (per device; they're cheap to rewrite).
  useEffect(() => {
    AsyncStorage.getItem(LINES_KEY)
      .then((raw) => raw && setLines(JSON.parse(raw) as ReminderLines))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(TALKED_KEY)
      .then((raw) => raw && setTalked(JSON.parse(raw) as string[]))
      .catch(() => undefined);
  }, []);

  const markTalked = useCallback(() => {
    const day = dateKey();
    setTalked((days) => {
      if (days.includes(day)) return days;
      const next = [...days, day].slice(-14);
      AsyncStorage.setItem(TALKED_KEY, JSON.stringify(next)).catch(() => undefined);
      return next;
    });
  }, []);

  // Re-plan each time the app comes back to the foreground (a new day, a check-in done elsewhere).
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setWake((w) => w + 1));
    return () => sub.remove();
  }, []);

  const today = dateKey();
  const key = linesKey(data.habits, data.plan, today);
  const active = notificationsSupported && loaded && settings.enabled;

  // The coach's daily pass: fresh words when they're from another day or the habits/plan changed.
  useEffect(() => {
    if (!active || data.habits.length + data.plan.length === 0) return;
    const fresh = lines && lines.key === key && dayOf(lines.writtenAt) === today;
    if (fresh || writing.current || Date.now() - lastTry.current < RETRY_MS) return;
    const t = setTimeout(async () => {
      writing.current = true;
      lastTry.current = Date.now();
      try {
        const brief = buildBrief(data, settings);
        const res = await fetch('/api/reminders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(await authHeader()) },
          body: JSON.stringify({ brief }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const parsed = parseReminderLines(await res.json(), {
          habitIds: brief.habits.map((h) => h.id),
          planIds: brief.plan.map((p) => p.id),
          from: brief.today,
          to: brief.until,
        });
        const next: ReminderLines = { ...parsed, writtenAt: new Date().toISOString(), key };
        setLines(next);
        await AsyncStorage.setItem(LINES_KEY, JSON.stringify(next));
      } catch (e) {
        // Reminders still go out with the app's own wording.
        console.warn('Could not write reminders', e);
      } finally {
        writing.current = false;
      }
    }, 3000);
    return () => clearTimeout(t);
    // Only the inputs that should trigger a rewrite.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, key, today, lines, wake]);

  // Schedule: cheap and local, so redo it on every relevant change.
  const answered = useMemo(() => {
    const days = new Set<string>();
    for (const [d, msgs] of Object.entries(data.checkins)) if (msgs.length) days.add(d);
    for (const [d, logs] of Object.entries(data.log)) if (Object.keys(logs).length) days.add(d);
    for (const d of talked) days.add(d);
    return days;
  }, [data.checkins, data.log, talked]);

  useEffect(() => {
    if (!notificationsSupported || !loaded) return;
    const t = setTimeout(() => {
      const plan = planReminders({
        settings,
        habits: data.habits,
        log: data.log,
        plan: data.plan,
        lines,
        answered,
        serverNudges,
      });
      (settings.enabled ? scheduleReminders(plan) : cancelReminders().then(() => 0))
        .then(setScheduled)
        .catch((e) => console.warn('Could not schedule reminders', e));
    }, 1000);
    return () => clearTimeout(t);
  }, [loaded, settings, data.habits, data.log, data.plan, lines, answered, wake, serverNudges]);

  const update = useCallback(
    (patch: Partial<ReminderSettings>) => setReminders({ ...settings, ...patch }),
    [settings, setReminders],
  );

  const enable = useCallback(async (patch: Partial<ReminderSettings> = {}) => {
    const ok = await requestNotifications().catch(() => false);
    if (ok) setReminders({ ...settings, ...patch, enabled: true });
    return ok;
  }, [settings, setReminders]);

  const value = useMemo(
    () => ({ supported: notificationsSupported, settings, lines, scheduled, enable, update, markTalked }),
    [settings, lines, scheduled, enable, update, markTalked],
  );
  return <ReminderContext.Provider value={value}>{children}</ReminderContext.Provider>;
}

export function useReminders(): Reminders {
  const r = useContext(ReminderContext);
  if (!r) throw new Error('useReminders must be used inside ReminderProvider');
  return r;
}
