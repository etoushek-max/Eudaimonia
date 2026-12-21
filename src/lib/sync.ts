// Cloud sync, the pure part: app data <-> table rows (supabase/migrations), what changed, and merging.
// The phone keeps the working copy; these rows are what is saved to the user's account.
// No network here, so it can be tested on its own (tests/sync.test.ts).

import type { AreaDetail } from './area-detail';
import type { Consent } from './consent';
import type { Influences } from './influences';
import type { LifeMap } from './life-map';
import type { Pulse } from './pulse';
import { parseReminderSettings, type ReminderSettings } from './reminders';
import { EMPTY_DATA, type AppData, type ChatMessage, type Habit, type LogStatus } from './types';
import type { PlanItem } from './week';

export const TABLES = [
  'user_state',
  'habits',
  'habit_logs',
  'life_maps',
  'area_details',
  'pulses',
  'plan_items',
  'messages',
] as const;
export type Table = (typeof TABLES)[number];

/** One row as the app sends it (user_id and updated_at are added when pushing). */
export type Row = { key: string } & Record<string, unknown>;
/** Every table, as key -> row. */
export type Tables = Record<Table, Record<string, Row>>;

export interface Changes {
  upserts: Partial<Record<Table, Row[]>>;
  deletes: Partial<Record<Table, string[]>>;
}

const USER_STATE_KEY = 'me';
const COACH_THREAD = 'coach';
const CHECKIN_PREFIX = 'checkin:';

export function emptyTables(): Tables {
  return Object.fromEntries(TABLES.map((t) => [t, {}])) as unknown as Tables;
}

/** A timestamp Postgres will accept, or null. */
const ts = (s: unknown): string | null => (typeof s === 'string' && s && !Number.isNaN(Date.parse(s)) ? s : null);
/** A "YYYY-MM-DD" day, or null. */
const day = (s: unknown): string | null => (typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null);
const pad = (n: number) => String(n).padStart(5, '0');

/** Add a row under `key`, or `key#1`, `key#2`… if that key is taken (e.g. two maps with the same time). */
function put(table: Record<string, Row>, key: string, row: Omit<Row, 'key'>) {
  let k = key;
  for (let n = 1; table[k]; n++) k = `${key}#${n}`;
  table[k] = { key: k, ...row };
}

function putThread(t: Tables, thread: string, messages: ChatMessage[]) {
  messages.forEach((m, i) =>
    put(t.messages, `${thread}|${pad(i)}`, { thread, position: i, role: m.role, content: m.content }),
  );
}

export function appDataToRows(d: AppData): Tables {
  const t = emptyTables();

  if (d.profile !== null || d.profileUpdatedAt !== null || d.influences || d.consent || d.tourDoneAt || d.reminders || d.lookBackAt) {
    put(t.user_state, USER_STATE_KEY, {
      vision_profile: d.profile,
      profile_updated_at: ts(d.profileUpdatedAt),
      tone: d.influences?.tone ?? null,
      terms_version: d.consent?.termsVersion ?? null,
      data: {
        profile: d.profile,
        profileUpdatedAt: d.profileUpdatedAt,
        influences: d.influences,
        consent: d.consent,
        tourDoneAt: d.tourDoneAt,
        reminders: d.reminders,
        lookBackAt: d.lookBackAt,
      },
    });
  }
  for (const h of d.habits) {
    put(t.habits, h.id, { name: h.name, area: h.area, created_at: ts(h.createdAt), data: h });
  }
  for (const [date, byHabit] of Object.entries(d.log)) {
    if (!day(date)) continue;
    for (const [habitId, status] of Object.entries(byHabit)) {
      put(t.habit_logs, `${date}|${habitId}`, { day: date, habit_id: habitId, status });
    }
  }
  d.lifeMaps.forEach((m, i) =>
    put(t.life_maps, m.takenAt || `map-${i}`, { taken_at: ts(m.takenAt), scale: m.scale ?? null, focus: m.focus, data: m }),
  );
  d.areaDetails.forEach((a, i) =>
    put(t.area_details, `${a.area}|${a.takenAt || i}`, { area: a.area, taken_at: ts(a.takenAt), data: a }),
  );
  d.pulses.forEach((p, i) => put(t.pulses, p.takenAt || `pulse-${i}`, { taken_at: ts(p.takenAt), data: p }));
  for (const p of d.plan) {
    put(t.plan_items, p.id, { day: day(p.date), title: p.title, done: p.done, data: p });
  }
  putThread(t, COACH_THREAD, d.coachThread);
  for (const [date, messages] of Object.entries(d.checkins)) putThread(t, `${CHECKIN_PREFIX}${date}`, messages);
  return t;
}

const byTime = (a: { takenAt?: string }, b: { takenAt?: string }) =>
  (a.takenAt ?? '').localeCompare(b.takenAt ?? '');
const dataOf = <T>(table: Record<string, Row>) => Object.values(table).map((r) => r.data as T);

/** Rebuild app data from rows (the server's, or our own). Lists come back oldest first. */
export function rowsToAppData(t: Tables): AppData {
  const state = t.user_state[USER_STATE_KEY]?.data as
    | {
        profile?: string | null;
        profileUpdatedAt?: string | null;
        influences?: Influences | null;
        consent?: Consent | null;
        tourDoneAt?: string | null;
        reminders?: ReminderSettings | null;
        lookBackAt?: string | null;
      }
    | undefined;

  const log: AppData['log'] = {};
  for (const r of Object.values(t.habit_logs)) {
    const date = String(r.day).slice(0, 10);
    (log[date] ??= {})[String(r.habit_id)] = r.status as LogStatus;
  }

  const threads = new Map<string, Row[]>();
  for (const r of Object.values(t.messages)) {
    const name = String(r.thread);
    if (!threads.has(name)) threads.set(name, []);
    threads.get(name)!.push(r);
  }
  const toMessages = (rows: Row[]): ChatMessage[] =>
    [...rows]
      .sort((a, b) => Number(a.position) - Number(b.position))
      .map((r) => ({ role: r.role, content: r.content }) as ChatMessage);
  const checkins: AppData['checkins'] = {};
  for (const [name, rows] of threads) {
    if (name.startsWith(CHECKIN_PREFIX)) checkins[name.slice(CHECKIN_PREFIX.length)] = toMessages(rows);
  }

  return {
    ...EMPTY_DATA,
    profile: state?.profile ?? null,
    profileUpdatedAt: state?.profileUpdatedAt ?? null,
    influences: state?.influences ?? null,
    consent: state?.consent ?? null,
    tourDoneAt: state?.tourDoneAt ?? null,
    lookBackAt: state?.lookBackAt ?? null,
    reminders: parseReminderSettings(state?.reminders),
    habits: dataOf<Habit>(t.habits).sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? '')),
    log,
    lifeMaps: dataOf<LifeMap>(t.life_maps).sort(byTime),
    areaDetails: dataOf<AreaDetail>(t.area_details).sort(byTime),
    pulses: dataOf<Pulse>(t.pulses).sort(byTime),
    plan: dataOf<PlanItem>(t.plan_items).sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)),
    coachThread: toMessages(threads.get(COACH_THREAD) ?? []),
    checkins,
  };
}

/** Raw rows from the server -> the same shape the app produces, so they compare cleanly. */
export function normalize(t: Tables): Tables {
  return appDataToRows(rowsToAppData(t));
}

/** JSON with sorted object keys, so equal rows always compare equal. */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v)
      .sort()
      .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(v ?? null);
}

/** What to send so the server goes from `prev` to `next`. */
export function diff(prev: Tables, next: Tables): Changes {
  const changes: Changes = { upserts: {}, deletes: {} };
  for (const table of TABLES) {
    const before = prev[table] ?? {};
    const after = next[table] ?? {};
    const upserts = Object.values(after).filter((r) => !before[r.key] || stable(before[r.key]) !== stable(r));
    const deletes = Object.keys(before).filter((k) => !after[k]);
    if (upserts.length) changes.upserts[table] = upserts;
    if (deletes.length) changes.deletes[table] = deletes;
  }
  return changes;
}

export function isEmptyChanges(c: Changes): boolean {
  return Object.keys(c.upserts).length === 0 && Object.keys(c.deletes).length === 0;
}

export function isEmptyTables(t: Tables): boolean {
  return TABLES.every((table) => Object.keys(t[table] ?? {}).length === 0);
}

/** Apply changes to a copy of `base`. */
export function apply(base: Tables, changes: Changes): Tables {
  const out = Object.fromEntries(TABLES.map((t) => [t, { ...(base[t] ?? {}) }])) as unknown as Tables;
  for (const table of TABLES) {
    for (const k of changes.deletes[table] ?? []) delete out[table][k];
    for (const r of changes.upserts[table] ?? []) out[table][r.key] = r;
  }
  return out;
}

type UserState = Pick<AppData, 'profile' | 'profileUpdatedAt' | 'influences' | 'consent' | 'tourDoneAt' | 'reminders' | 'lookBackAt'>;
const USER_FIELDS = ['profile', 'profileUpdatedAt', 'influences', 'consent', 'tourDoneAt', 'reminders', 'lookBackAt'] as const;

const userState = (t: Tables): UserState | null =>
  (t.user_state[USER_STATE_KEY]?.data as UserState | undefined) ?? null;

/**
 * Bring this device and the account together when they sign in.
 * - `synced`: what this device last saved to the account (null on a device that never has).
 * - Changes made here since then are applied on top of the account's current rows, so edits from
 *   another device are kept too. A device that never synced keeps everything from both sides.
 * - The per-user row (vision, influences, consent) is merged field by field, so agreeing to the terms
 *   on a new phone doesn't wipe the vision saved from the old one.
 */
export function reconcile(cloud: Tables, local: Tables, synced: Tables | null): Tables {
  const fresh = !synced || isEmptyTables(local);
  const out = fresh
    ? apply(cloud, { upserts: Object.fromEntries(TABLES.map((t) => [t, Object.values(local[t])])), deletes: {} })
    : apply(cloud, diff(synced, local));

  const c = userState(cloud);
  const l = userState(local);
  if (c && l) {
    const s = synced ? userState(synced) : null;
    const merged = Object.fromEntries(
      USER_FIELDS.map((f) => {
        const localChanged = fresh ? l[f] != null : stable(l[f]) !== stable(s?.[f] ?? null);
        return [f, localChanged ? l[f] : (c[f] ?? null)];
      }),
    ) as UserState;
    out.user_state = appDataToRows({ ...EMPTY_DATA, ...merged }).user_state;
  }
  return out;
}
