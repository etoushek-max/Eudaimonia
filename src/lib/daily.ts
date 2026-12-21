// Theo's home: the daily check-in opener, habit ticks from conversation, and how much chat the coach sees.
// Plain functions (no React), so tests run them in Node.

import { dateKey } from './dates';
import { AREAS, type Area, type ChatMessage, type Habit, type HabitLog, type LogStatus } from './types';
import { isScheduled, type PlanItem } from './week';

/** Days since the last look-back (or since they started) before Theo offers the next one. */
export const LOOK_BACK_DAYS = 7;

/** Answers to the weekly "How did it go?"; the last one skips the look-back. */
export const WEEK_ANSWERS = ['Went well', 'Some of it', 'Not much', 'Not today'];

/** Their answer when Theo offers reminders for a goal they missed: turns on reminders and habit nudges. */
export const REMIND_ME = 'Yes, remind me';

/** Messages the coach sees from the one long conversation; the Vision Profile carries the rest. */
export const CONTEXT_MESSAGES = 40;

const block = (title: string, lines: string[]) => `\`\`\`\n# ${title}\n${lines.map((l) => `- ${l}`).join('\n')}\n\`\`\``;

/**
 * Theo's first message of the day, written on the device (no AI call, so it's instant and free).
 * Morning: what's on today. Afternoon/evening: how it went, naming habits not ticked off yet.
 * Once a week (LOOK_BACK_DAYS since they last answered one, or since they started), it offers a look
 * back instead. It has its own timer: Theo updating the Vision Profile no longer pushes it back.
 */
export function dailyOpener(opts: {
  habits: Habit[];
  log: HabitLog;
  profileUpdatedAt: string | null;
  /** When they last answered the weekly look-back. */
  lookBackAt?: string | null;
  /** When they started (their first life map), for the first look-back. */
  startedAt?: string | null;
  /** One-off things they planned or promised; today's unfinished ones are named too. */
  plan?: PlanItem[];
  now?: Date;
}): string {
  const now = opts.now ?? new Date();
  const today = dateKey(now);
  const hour = now.getHours();
  const scheduled = opts.habits.filter((h) => isScheduled(h, today));
  const tasks = (opts.plan ?? []).filter((p) => p.date === today && !p.done).map((p) => p.title);
  const due = [...scheduled.map((h) => h.name), ...tasks];
  const open = [...scheduled.filter((h) => !opts.log[today]?.[h.id]).map((h) => h.name), ...tasks];
  const names = (xs: string[]) => xs.join(', ');

  const anchor = opts.lookBackAt ?? opts.startedAt ?? opts.profileUpdatedAt;
  const since = anchor ? new Date(anchor).getTime() : NaN;
  const daysSince = Number.isNaN(since) ? 0 : Math.floor((now.getTime() - since) / 86_400_000);
  if (daysSince >= LOOK_BACK_DAYS) {
    return [
      `${greeting(hour)} It's been a week. How did it go with what you set out to do?`,
      block('Choices', WEEK_ANSWERS),
    ].join('\n\n');
  }

  if (hour < 12) {
    const plan = due.length ? ` On your list today: ${names(due)}.` : '';
    return [
      `${greeting(hour)}${plan} What would make today a good day?`,
      block('Choices', due.length ? ["I'm on it", 'Today looks tricky', 'Something else on my mind'] : ['Plan my day with me', 'Something on my mind']),
    ].join('\n\n');
  }

  if (open.length) {
    return [
      `${greeting(hour)} How's today going? Did you get to ${open.length === 1 ? open[0] : `these: ${names(open)}`}?`,
      block('Choices', open.length === 1 ? ['Done', 'Not yet', 'Not today'] : ['Did them all', 'Some of them', 'Not today']),
    ].join('\n\n');
  }
  return [
    `${greeting(hour)} How did today go?`,
    block('Choices', ['Good day', 'Mixed', 'Hard day']),
  ].join('\n\n');
}

function greeting(hour: number): string {
  if (hour < 12) return 'Morning.';
  if (hour < 17) return 'Hi.';
  return 'Evening.';
}

// "# Habit log" block: the coach ticks off habits from what they say ("- Evening walk | done").
const HABIT_LOG = /```[a-z]*\s*\n#\s*Habit log\s*\n([\s\S]*?)```/i;

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function ticks(text: string, items: { id: string; name: string }[]): { id: string; status: LogStatus }[] {
  const match = text.match(HABIT_LOG);
  if (!match) return [];
  const out: { id: string; status: LogStatus }[] = [];
  for (const line of match[1].split('\n')) {
    const m = line.trim().match(/^[-*]\s*(.+?)\s*\|\s*(done|missed)\s*$/i);
    if (!m) continue;
    const name = norm(m[1]);
    if (!name) continue;
    const item = items.find((h) => norm(h.name) === name) ?? items.find((h) => norm(h.name).includes(name) || name.includes(norm(h.name)));
    if (item && !out.some((o) => o.id === item.id)) out.push({ id: item.id, status: m[2].toLowerCase() as LogStatus });
  }
  return out;
}

/** Habit ids and statuses from a coach reply's Habit log block (names matched loosely, case ignored). */
export function extractHabitLog(text: string, habits: Habit[]): { id: string; status: LogStatus }[] {
  return ticks(text, habits);
}

/** Today's unfinished plan items the coach logged as done ("called Mum"). Habits win a name clash. */
export function extractPlanDone(text: string, plan: PlanItem[], habits: Habit[], today: string = dateKey()): string[] {
  const habitIds = new Set(extractHabitLog(text, habits).map((t) => t.id));
  const open = plan.filter((p) => p.date === today && !p.done);
  return ticks(text, [...habits.filter((h) => habitIds.has(h.id)), ...open.map((p) => ({ id: p.id, name: p.title }))])
    .filter((t) => t.status === 'done' && !habitIds.has(t.id))
    .map((t) => t.id);
}

// "# Commitments" block: things they said they'd do ("- tomorrow 18:00 | Call Mum | Relationships").
const COMMITMENTS = /```[a-z]*\s*\n#\s*Commitments\s*\n([\s\S]*?)```/i;
const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
/** Most commitments saved from one reply. */
export const MAX_COMMITMENTS = 5;

/** When a commitment is due: today, tomorrow, a weekday (the next one, today included) or a date up to 2 weeks out. */
function dueDate(word: string, now: Date): string | null {
  const w = word.toLowerCase();
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (w === 'today' || w === 'tonight') return dateKey(day);
  if (w === 'tomorrow') {
    day.setDate(day.getDate() + 1);
    return dateKey(day);
  }
  const wd = WEEKDAYS.indexOf(w.slice(0, 3));
  if (wd >= 0 && /^[a-z]+$/.test(w)) {
    day.setDate(day.getDate() + ((wd - day.getDay() + 7) % 7));
    return dateKey(day);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(w)) {
    const until = new Date(day);
    until.setDate(until.getDate() + 14);
    return w >= dateKey(day) && w <= dateKey(until) ? w : null;
  }
  return null;
}

/** Things they promised in chat, as plan items for their week (and Theo's follow-ups). */
export function extractCommitments(text: string, now: Date = new Date()): Omit<PlanItem, 'id' | 'done'>[] {
  const match = text.match(COMMITMENTS);
  if (!match) return [];
  const out: Omit<PlanItem, 'id' | 'done'>[] = [];
  for (const line of match[1].split('\n')) {
    const m = line.trim().match(/^[-*]\s*(\S+)\s*((?:[01]?\d|2[0-3]):[0-5]\d)?\s*\|\s*([^|]+?)\s*(?:\|\s*(.+?)\s*)?$/);
    if (!m) continue;
    const date = dueDate(m[1], now);
    const title = m[3].replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 120);
    if (!date || !title) continue;
    const area: Area = AREAS.find((a) => a.toLowerCase() === (m[4] ?? '').toLowerCase()) ?? 'Other';
    const time = m[2] ? m[2].padStart(5, '0') : '';
    if (!out.some((o) => o.date === date && norm(o.title) === norm(title))) out.push({ title, area, date, time });
  }
  return out.slice(0, MAX_COMMITMENTS);
}

/** Commitments not already in the plan on the same day (so repeating one doesn't add it twice). */
export function newCommitments(items: Omit<PlanItem, 'id' | 'done'>[], plan: PlanItem[]): Omit<PlanItem, 'id' | 'done'>[] {
  return items.filter((c) => !plan.some((p) => p.date === c.date && norm(p.title) === norm(c.title)));
}

/** The reply without its Habit log and Commitments blocks, for the chat view. */
export function withoutHabitLog(text: string): { text: string; hadLog: boolean; hadCommitments: boolean } {
  const log = text.match(HABIT_LOG);
  let out = log ? text.replace(log[0], '') : text;
  const promised = out.match(COMMITMENTS);
  if (promised) out = out.replace(promised[0], '');
  return { text: out.trim(), hadLog: !!log, hadCommitments: !!promised };
}

/** The recent end of the conversation for the coach: at most CONTEXT_MESSAGES, starting with their message. */
export function recentWindow(messages: ChatMessage[]): ChatMessage[] {
  const window = messages.slice(-CONTEXT_MESSAGES);
  const firstUser = window.findIndex((m) => m.role === 'user');
  return firstUser > 0 ? window.slice(firstUser) : window;
}
