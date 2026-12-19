import { dateKey, lastNDays } from './dates';
import type { Area, Habit, HabitLog, LogStatus } from './types';
import { isScheduled } from './week';

export interface HabitStats {
  days: { key: string; status: LogStatus | null; scheduled: boolean }[];
  doneThisWeek: number;
  /** Scheduled days in the last 7 (7 for daily habits). */
  plannedThisWeek: number;
  /** Two misses in a row, most recent first — time for a gentle regroup. */
  missedTwice: boolean;
  totalDone: number;
}

export function habitStats(habit: Habit, log: HabitLog, window = 14): HabitStats {
  const days = lastNDays(window).map((key) => ({
    key,
    status: log[key]?.[habit.id] ?? null,
    scheduled: isScheduled(habit, key),
  }));
  const week = days.slice(-7);
  const logged = days.filter((d) => d.status !== null);
  const lastTwo = logged.slice(-2);
  const totalDone = Object.values(log).filter((day) => day[habit.id] === 'done').length;
  return {
    days,
    doneThisWeek: week.filter((d) => d.status === 'done').length,
    plannedThisWeek: week.filter((d) => d.scheduled).length,
    missedTwice: lastTwo.length === 2 && lastTwo.every((d) => d.status === 'missed'),
    totalDone,
  };
}

/** Completions needed for an area's picture to reach full colour. */
export const FULL_COLOUR_AT = 20;

/**
 * How much colour each area's vision panel has earned (0–1).
 * Built from total completions, so colour never fades — earned colour stays.
 */
export function areaColour(habits: Habit[], log: HabitLog): Record<Area, number> {
  const points: Record<Area, number> = { Body: 0, 'Time & attention': 0, Relationships: 0, Other: 0 };
  for (const habit of habits) {
    for (const day of Object.values(log)) {
      if (day[habit.id] === 'done') points[habit.area] += 1;
    }
  }
  const result = { ...points };
  for (const area of Object.keys(points) as Area[]) {
    result[area] = Math.min(1, points[area] / FULL_COLOUR_AT);
  }
  return result;
}

/** Plain-text summary of today's log, sent to the coach as context. */
export function todaySummary(habits: Habit[], log: HabitLog, key = dateKey()): string {
  if (habits.length === 0) return 'No active habits yet.';
  return habits
    .map((h) => {
      const status = log[key]?.[h.id];
      const stats = habitStats(h, log);
      const label =
        status === 'done'
          ? 'done'
          : status === 'missed'
            ? 'missed'
            : isScheduled(h, key)
              ? 'not logged yet'
              : 'not scheduled today';
      const flag = stats.missedTwice ? ' (missed twice in a row)' : '';
      return `- ${h.name}: ${label}; ${stats.doneThisWeek}/${stats.plannedThisWeek} this week${flag}`;
    })
    .join('\n');
}

/** A day counts as "showing up" when at least one habit was done. */
const showedUp = (log: HabitLog, key: string) => Object.values(log[key] ?? {}).includes('done');

/**
 * Days showing up in a row, ending today (or yesterday, so the streak isn't "lost" before today's
 * habit is done), plus the best run ever and the total. Gentle on purpose: one done habit is enough.
 */
export function showingUp(log: HabitLog, today: Date = new Date()): { streak: number; best: number; total: number } {
  const days = Object.keys(log).filter((k) => showedUp(log, k)).sort();
  const set = new Set(days);
  const back = (d: Date, n: number) => dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - n));
  let streak = 0;
  const start = set.has(dateKey(today)) ? 0 : 1;
  while (set.has(back(today, start + streak))) streak++;
  let best = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const k of days) {
    const [y, m, d] = k.split('-').map(Number);
    const day = new Date(y, m - 1, d);
    run = prev && dateKey(new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + 1)) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return { streak, best: Math.max(best, streak), total: days.length };
}

/** First vs latest score for each key both have (life map areas or pulse dimensions), biggest change first. */
export function thenVsNow<K extends string>(
  first: Partial<Record<K, number>>,
  latest: Partial<Record<K, number>>,
): { key: K; then: number; now: number; change: number }[] {
  return (Object.keys(latest) as K[])
    .filter((k) => typeof first[k] === 'number' && typeof latest[k] === 'number')
    .map((k) => ({ key: k, then: first[k]!, now: latest[k]!, change: latest[k]! - first[k]! }))
    .sort((a, b) => b.change - a.change);
}
