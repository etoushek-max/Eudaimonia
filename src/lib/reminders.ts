// Reminders: which notifications to schedule for the next few days, and what they say.
// The coach (cheap model) writes the words and suggests a few extra touchpoints; this code decides
// how many, and when (spec: "AI decides what; code decides how much").
import { dateKey, lastNDays } from './dates';
import { FREE_REMINDERS_PER_DAY } from './plan';
import type { Habit, HabitLog } from './types';
import { fromKey, isScheduled, type PlanItem } from './week';

export type CheckinFrequency = 'daily' | 'weekdays' | 'every-other-day' | 'off';
export const CHECKIN_FREQUENCIES: readonly CheckinFrequency[] = ['daily', 'weekdays', 'every-other-day', 'off'];

export interface ReminderSettings {
  enabled: boolean;
  /** Evening check-in, "HH:MM". */
  checkinTime: string;
  /** How often check-ins come: the user's choice is a ceiling the coach can't exceed. */
  checkins: CheckinFrequency;
  /** A nudge at each habit's own time (opt-in, per the spec). */
  habitNudges: boolean;
  /** A nudge for the week's one-off tasks, at their time (or 9am if none). */
  planNudges: boolean;
  /** Extra touchpoints the coach picks from their goals (at most one a day, three a week). */
  coachNudges: boolean;
  /** Plain "Your check-in is ready" wording, for shared or visible screens. */
  discreet: boolean;
  /** No coach nudges between these times. */
  quietStart: string;
  quietEnd: string;
}

export const DEFAULT_REMINDERS: ReminderSettings = {
  enabled: false,
  checkinTime: '20:00',
  checkins: 'daily',
  habitNudges: false,
  planNudges: true,
  coachNudges: true,
  discreet: false,
  quietStart: '22:00',
  quietEnd: '07:00',
};

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const time = (v: unknown, fallback: string) => (typeof v === 'string' && TIME.test(v) ? v : fallback);
const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);

/** Validate saved or synced settings; anything missing or odd falls back to the default. */
export function parseReminderSettings(input: unknown): ReminderSettings | null {
  if (typeof input !== 'object' || input === null) return null;
  const s = input as Record<string, unknown>;
  const d = DEFAULT_REMINDERS;
  return {
    enabled: bool(s.enabled, d.enabled),
    checkinTime: time(s.checkinTime, d.checkinTime),
    checkins: CHECKIN_FREQUENCIES.includes(s.checkins as CheckinFrequency) ? (s.checkins as CheckinFrequency) : d.checkins,
    habitNudges: bool(s.habitNudges, d.habitNudges),
    planNudges: bool(s.planNudges, d.planNudges),
    coachNudges: bool(s.coachNudges, d.coachNudges),
    discreet: bool(s.discreet, d.discreet),
    quietStart: time(s.quietStart, d.quietStart),
    quietEnd: time(s.quietEnd, d.quietEnd),
  };
}

/** Words written by the coach for the coming days. Every field is optional; code fills the gaps. */
export interface ReminderLines {
  /** When they were written. */
  writtenAt: string;
  /** What they were written for (see linesKey), so changes to habits or plan ask for fresh ones. */
  key: string;
  /** Check-in messages, used in turn. */
  checkins: string[];
  /** Habit id -> nudge lines, used in turn. */
  habits: Record<string, string[]>;
  /** Plan item id -> one nudge line. */
  plan: Record<string, string>;
  /** Extra touchpoints the coach chose from their goals. */
  nudges: CoachNudge[];
}

export interface CoachNudge {
  /** "YYYY-MM-DD" */
  date: string;
  /** "HH:MM" */
  time: string;
  text: string;
  /** Why the coach chose it, shown in Settings so the user can see what it's doing. */
  why: string;
}

export const MAX_LINE = 140;
export const MAX_NUDGES = 3;
const MAX_LINES_EACH = 7;

const line = (v: unknown): string =>
  typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_LINE) : '';
const lines = (v: unknown): string[] =>
  Array.isArray(v) ? v.map(line).filter(Boolean).slice(0, MAX_LINES_EACH) : [];

/** Validate the coach's lines (from the server, or saved on the device). Unknown ids are dropped. */
export function parseReminderLines(
  input: unknown,
  known: { habitIds: string[]; planIds: string[]; from: string; to: string },
): Omit<ReminderLines, 'writtenAt' | 'key'> {
  const m = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const pick = (obj: unknown, ids: string[]) =>
    Object.entries(typeof obj === 'object' && obj !== null ? obj : {}).filter(([id]) => ids.includes(id));
  return {
    checkins: lines(m.checkins),
    habits: Object.fromEntries(
      pick(m.habits, known.habitIds)
        .map(([id, v]) => [id, lines(v)] as const)
        .filter(([, v]) => v.length),
    ),
    plan: Object.fromEntries(
      pick(m.plan, known.planIds)
        .map(([id, v]) => [id, line(v)] as const)
        .filter(([, v]) => v),
    ),
    nudges: (Array.isArray(m.nudges) ? m.nudges : [])
      .flatMap((n): CoachNudge[] => {
        if (typeof n !== 'object' || n === null) return [];
        const x = n as Record<string, unknown>;
        const date = typeof x.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.date) ? x.date : '';
        const text = line(x.text);
        if (!date || date < known.from || date > known.to || !text || !TIME.test(String(x.time))) return [];
        return [{ date, time: String(x.time), text, why: line(x.why) }];
      })
      .slice(0, MAX_NUDGES),
  };
}

/** Changes when the habits or the coming plan change, so the coach rewrites the lines. */
export function linesKey(habits: Habit[], plan: PlanItem[], from: string): string {
  const h = habits.map((x) => `${x.id}@${x.time}/${x.days?.join('') ?? '*'}`).join(',');
  const p = plan
    .filter((x) => x.date >= from)
    .map((x) => `${x.id}@${x.date}T${x.time}`)
    .join(',');
  return `${h}|${p}`;
}

export type ReminderKind = 'checkin' | 'habit' | 'plan' | 'coach';

export interface Reminder {
  id: string;
  kind: ReminderKind;
  /** Local time to show it. */
  at: Date;
  title: string;
  body: string;
  /** Where a tap takes them. */
  url: string;
}

/** Most reminders on one day, and in total (iOS keeps at most 64 pending per app). */
export const MAX_PER_DAY = FREE_REMINDERS_PER_DAY;
export const MAX_TOTAL = 60;
const DAYS_AHEAD = 7;

// Rotating encouragement when the coach hasn't written lines (spec: identity, philosophy, small tips).
const ENCOURAGEMENT = [
  "Every rep is a vote for who you're becoming.",
  'Small and done beats big and skipped.',
  '"First say to yourself what you would be; then do what you have to do." — Epictetus',
  'The tiny version counts.',
  '"Well-being is realised by small steps." — Zeno',
  'Show up for future you.',
];
const CHECKIN_DEFAULTS = [
  'How did today go? Under a minute to check in.',
  'A quick look back at your day?',
  'How did your plan hold up today?',
];

/** The evening check-in for a day with things they planned or promised: "Today's plan: Call Mum. Did it happen?" */
export function followUp(titles: string[]): string {
  if (!titles.length) return '';
  const text = `Today's plan: ${titles.join(', ')}. ${titles.length === 1 ? 'Did it happen?' : 'How did it go?'}`;
  return text.length <= MAX_LINE ? text : `You had ${titles.length} things planned today. How did they go?`;
}

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** True if HH:MM falls in the quiet window (which may run over midnight). */
export function inQuietHours(hhmm: string, start: string, end: string): boolean {
  const t = minutes(hhmm);
  const [s, e] = [minutes(start), minutes(end)];
  return s <= e ? t >= s && t < e : t >= s || t < e;
}

function at(key: string, hhmm: string): Date {
  const d = fromKey(key);
  const [h, m] = hhmm.split(':').map(Number);
  d.setHours(h, m, 0, 0);
  return d;
}

/**
 * Back off when ignored (spec): if the last 3 check-ins went unanswered, check in every other day
 * instead (never more often than they chose). `answered` holds days they checked in or logged a habit.
 */
export function ignoredCheckins(answered: Set<string>, now: Date, since = ''): number {
  if (answered.has(dateKey(now))) return 0;
  let ignored = 0;
  for (const key of lastNDays(4, now).slice(0, 3).reverse()) {
    // Days before they had any habits don't count as ignored.
    if (answered.has(key) || key < since) break;
    ignored++;
  }
  return ignored;
}

/** Fade as habits stick (spec): done on at least 5 of its last 7 scheduled days. */
export function isSticking(habit: Habit, log: HabitLog, now: Date): boolean {
  const scheduled = lastNDays(28, now)
    .slice(0, -1)
    .filter((k) => isScheduled(habit, k))
    .slice(-7);
  return scheduled.length >= 7 && scheduled.filter((k) => log[k]?.[habit.id] === 'done').length >= 5;
}

export interface PlanInput {
  settings: ReminderSettings;
  habits: Habit[];
  log: HabitLog;
  plan: PlanItem[];
  lines: ReminderLines | null;
  /** Days with a check-in conversation or a logged habit. */
  answered: Set<string>;
  now?: Date;
  /**
   * The accountability partner (server) is nudging this phone for anything with a set time, with
   * Done / Later / Skip buttons and follow-ups. Local nudges for those step aside so nothing doubles.
   */
  serverNudges?: boolean;
}

/** Everything to schedule for the next 7 days, soonest first, within the code's limits. */
export function planReminders(input: PlanInput): Reminder[] {
  const { settings: s, habits, log, plan, lines: l, answered } = input;
  const now = input.now ?? new Date();
  if (!s.enabled) return [];
  const today = dateKey(now);
  const since = habits.reduce((min, h) => (h.createdAt && h.createdAt.slice(0, 10) < min ? h.createdAt.slice(0, 10) : min), today);
  const backOff = ignoredCheckins(answered, now, since) >= 3;
  const days = Array.from({ length: DAYS_AHEAD }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() + i);
    return dateKey(d);
  });
  const hide = s.discreet;
  const out: Reminder[] = [];

  days.forEach((key, i) => {
    const day: Reminder[] = [];
    const weekday = fromKey(key).getDay();

    // The evening check-in, as often as they chose (or less, after being ignored).
    const often =
      s.checkins === 'daily'
        ? true
        : s.checkins === 'weekdays'
          ? weekday >= 1 && weekday <= 5
          : s.checkins === 'every-other-day'
            ? i % 2 === 0
            : false;
    const checkedInToday = key === today && answered.has(today);
    // Things they planned or promised Theo for that day: the check-in asks about them by name.
    const promised = plan.filter((p) => p.date === key && !p.done).map((p) => p.title);
    if (often && (habits.length > 0 || promised.length > 0) && !checkedInToday && (!backOff || i % 2 === 1)) {
      const text =
        followUp(promised) ||
        l?.checkins[i % Math.max(1, l.checkins.length)] ||
        CHECKIN_DEFAULTS[i % CHECKIN_DEFAULTS.length];
      day.push({
        id: `checkin-${key}`,
        kind: 'checkin',
        at: at(key, s.checkinTime),
        title: hide ? 'Eudaimonia' : 'Theo',
        body: hide ? 'Your check-in is ready.' : text,
        url: '/',
      });
    }

    // One-off tasks from the week plan: their own plan, quoted back.
    if (s.planNudges) {
      for (const item of plan.filter((p) => p.date === key && !p.done && !(input.serverNudges && p.time))) {
        const custom = l?.plan[item.id];
        day.push({
          id: `plan-${item.id}`,
          kind: 'plan',
          at: at(key, item.time || '09:00'),
          title: hide ? 'Eudaimonia' : item.time ? item.title : `Today: ${item.title}`,
          body: hide ? 'Something from your plan.' : custom || ENCOURAGEMENT[(i + item.title.length) % ENCOURAGEMENT.length],
          url: '/week',
        });
      }
    }

    // Pre-habit nudges (opt-in), skipped once a habit sticks or it's already logged today.
    if (s.habitNudges && !input.serverNudges) {
      habits.forEach((h, n) => {
        if (!h.time || !isScheduled(h, key) || isSticking(h, log, now) || log[key]?.[h.id]) return;
        const own = l?.habits[h.id];
        const fallback = [h.when && `Your plan: ${h.when}.`, h.tiny && `Even the tiny version counts: ${h.tiny}.`]
          .filter(Boolean)
          .join(' ');
        day.push({
          id: `habit-${h.id}-${key}`,
          kind: 'habit',
          at: at(key, h.time),
          title: hide ? 'Eudaimonia' : h.name,
          body: hide
            ? 'A reminder from your plan.'
            : own?.length
              ? own[i % own.length]
              : fallback || ENCOURAGEMENT[(i + n) % ENCOURAGEMENT.length],
          url: '/',
        });
      });
    }

    // The coach's own touchpoints: at most one a day, never in quiet hours.
    if (s.coachNudges && !hide) {
      const nudge = l?.nudges.find((x) => x.date === key && !inQuietHours(x.time, s.quietStart, s.quietEnd));
      if (nudge)
        day.push({
          id: `coach-${key}`,
          kind: 'coach',
          at: at(key, nudge.time),
          title: 'Theo',
          body: nudge.text,
          url: '/',
        });
    }

    // Priority when a day is too full: check-in, then their plan, then habits, then the coach.
    const order: ReminderKind[] = ['checkin', 'plan', 'habit', 'coach'];
    day.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
    out.push(...day.filter((r) => r.at > now).slice(0, MAX_PER_DAY));
  });

  return out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAX_TOTAL);
}
