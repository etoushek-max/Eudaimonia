// Follow-through: are they doing what they said they would? Habits on their scheduled days, plus
// one-off tasks they planned or promised. Shown on Progress (by week and by month) and given to Theo
// for the weekly check-in. Plain functions, so tests run them in Node.
import { dateKey, dayOf } from './dates';
import type { AppData, Habit } from './types';
import { fromKey, isScheduled, weekKeys } from './week';

type Data = Pick<AppData, 'habits' | 'log' | 'plan'>;

export interface FollowThrough {
  /** First day of the period ("YYYY-MM-DD"). */
  start: string;
  label: string;
  done: number;
  planned: number;
  /** done / planned, or null when nothing was planned. */
  rate: number | null;
  habits: { id: string; name: string; done: number; planned: number }[];
  tasksDone: number;
  tasksPlanned: number;
}

/** Habits don't count on days before they existed. */
export const started = (h: Pick<Habit, 'createdAt'>, key: string) => !h.createdAt || dayOf(h.createdAt) <= key;

/** Follow-through over a set of days (only days up to today count as planned). */
export function followThrough(data: Data, keys: string[], label: string, today: string = dateKey()): FollowThrough {
  const past = keys.filter((k) => k <= today);
  const habits = data.habits.map((h) => {
    const days = past.filter((k) => started(h, k) && isScheduled(h, k));
    return { id: h.id, name: h.name, done: days.filter((k) => data.log[k]?.[h.id] === 'done').length, planned: days.length };
  });
  const tasks = data.plan.filter((p) => past.includes(p.date));
  const tasksDone = tasks.filter((p) => p.done).length;
  const done = habits.reduce((n, h) => n + h.done, 0) + tasksDone;
  const planned = habits.reduce((n, h) => n + h.planned, 0) + tasks.length;
  return {
    start: keys[0],
    label,
    done,
    planned,
    rate: planned ? done / planned : null,
    habits: habits.filter((h) => h.planned > 0),
    tasksDone,
    tasksPlanned: tasks.length,
  };
}

const short = (key: string) => fromKey(key).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

/** The last `n` weeks (Monday to Sunday), oldest first; the last is this week so far. */
export function byWeek(data: Data, n = 8, now: Date = new Date()): FollowThrough[] {
  const today = dateKey(now);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - 7 * (n - 1 - i));
    const keys = weekKeys(d);
    return followThrough(data, keys, short(keys[0]), today);
  });
}

/** The last `n` calendar months, oldest first; the last is this month so far. */
export function byMonth(data: Data, n = 6, now: Date = new Date()): FollowThrough[] {
  const today = dateKey(now);
  return Array.from({ length: n }, (_, i) => {
    const first = new Date(now.getFullYear(), now.getMonth() - (n - 1 - i), 1);
    const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const keys = Array.from({ length: days }, (_, d) => dateKey(new Date(first.getFullYear(), first.getMonth(), d + 1)));
    return followThrough(data, keys, first.toLocaleDateString(undefined, { month: 'short' }), today);
  });
}

const pct = (r: number | null) => (r === null ? 'nothing planned' : `${Math.round(r * 100)}%`);

/** For Theo's weekly check-in: what they said they'd do vs what they did, with real numbers. */
export function followThroughSummary(data: Data, now: Date = new Date()): string {
  if (data.habits.length === 0 && data.plan.length === 0) return 'Follow-through: (no habits or plans yet)';
  const weeks = byWeek(data, 5, now);
  const describe = (w: FollowThrough) =>
    [
      ...w.habits.map((h) => `${h.name} ${h.done}/${h.planned}`),
      ...(w.tasksPlanned ? [`one-off tasks ${w.tasksDone}/${w.tasksPlanned}`] : []),
    ].join(', ') || 'nothing planned';
  const last = weeks[weeks.length - 2];
  const thisWeek = weeks[weeks.length - 1];
  const trend = weeks
    .slice(0, -1)
    .map((w) => pct(w.rate))
    .join(' → ');
  return [
    'Follow-through (did they do what they said they would? habits on their scheduled days + planned tasks):',
    `- Last week (from ${last.label}): ${describe(last)} — ${pct(last.rate)}.`,
    `- This week so far: ${describe(thisWeek)} — ${pct(thisWeek.rate)}.`,
    `- Weekly trend, oldest first: ${trend}.`,
  ].join('\n');
}

// ── Progress over time (Progress tab: weeks or months) ────────────────────────────────────────

export interface OverTime {
  labels: string[];
  /** Follow-through per period, 0–1 (null: nothing planned). */
  followThrough: (number | null)[];
  /** Flourishing pulse average (1–10) as of the end of each period (null before the first). */
  pulse: (number | null)[];
  /** Each focus area's life-map score as of the end of each period. */
  areas: { area: string; values: (number | null)[] }[];
}

/** The last day ("YYYY-MM-DD") of a period that starts at `start`. */
const periodEnd = (start: string, unit: 'week' | 'month') => {
  const d = fromKey(start);
  if (unit === 'week') d.setDate(d.getDate() + 6);
  else d.setMonth(d.getMonth() + 1, 0);
  return dateKey(d);
};

export function overTime(
  data: Data & Pick<AppData, 'pulses' | 'lifeMaps'>,
  unit: 'week' | 'month',
  now: Date = new Date(),
): OverTime {
  const periods = unit === 'week' ? byWeek(data, 8, now) : byMonth(data, 6, now);
  const ends = periods.map((p) => periodEnd(p.start, unit));
  const asOf = <T extends { takenAt: string }>(list: T[], end: string) =>
    [...list].filter((x) => x.takenAt && dateKey(new Date(x.takenAt)) <= end).at(-1);
  const latest = data.lifeMaps.at(-1);
  const scale = latest?.scale ?? 'satisfaction';
  const maps = data.lifeMaps.filter((m) => (m.scale ?? 'satisfaction') === scale);
  return {
    labels: periods.map((p) => p.label),
    followThrough: periods.map((p) => p.rate),
    pulse: ends.map((end) => {
      const p = asOf(data.pulses, end);
      if (!p) return null;
      const values = Object.values(p.scores);
      return Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10;
    }),
    areas: (latest?.focus ?? []).map((area) => ({
      area,
      values: ends.map((end) => asOf(maps, end)?.scores[area] ?? null),
    })),
  };
}

// ── Week over week (top of Progress) ──────────────────────────────────────────────────────────

export interface WeekOverWeek {
  thisWeek: FollowThrough;
  lastWeek: FollowThrough;
  /** Each habit: last week's done/planned and this week's so far. */
  habits: { name: string; last: { done: number; planned: number } | null; now: { done: number; planned: number } }[];
  /** Parts of the focus areas they've rated: the rating as of the end of last week, and now. */
  parts: { area: string; part: string; last: number | null; now: number }[];
}

export function weekOverWeek(
  data: Data & Pick<AppData, 'areaDetails' | 'lifeMaps'>,
  now: Date = new Date(),
): WeekOverWeek {
  const [lastWeek, thisWeek] = byWeek(data, 2, now);
  const lastEnd = periodEnd(lastWeek.start, 'week');
  const habits = thisWeek.habits.map((h) => {
    const before = lastWeek.habits.find((x) => x.id === h.id);
    return { name: h.name, last: before ? { done: before.done, planned: before.planned } : null, now: { done: h.done, planned: h.planned } };
  });
  const focus = data.lifeMaps.at(-1)?.focus ?? [];
  const asOf = (area: string, end?: string) =>
    data.areaDetails
      .filter((d) => d.area === area && (!end || dateKey(new Date(d.takenAt)) <= end))
      .sort((a, b) => a.takenAt.localeCompare(b.takenAt))
      .at(-1);
  const parts = focus.flatMap((area) => {
    const current = asOf(area);
    if (!current) return [];
    const before = asOf(area, lastEnd);
    return Object.entries(current.scores).map(([part, score]) => ({ area, part, last: before?.scores[part] ?? null, now: score }));
  });
  return { thisWeek, lastWeek, habits, parts };
}
