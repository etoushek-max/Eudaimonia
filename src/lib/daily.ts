// Theo's home: the daily check-in opener, habit ticks from conversation, and how much chat the coach sees.
// Plain functions (no React), so tests run them in Node.

import { dateKey } from './dates';
import type { ChatMessage, Habit, HabitLog, LogStatus } from './types';
import { isScheduled } from './week';

/** Days without a Vision Profile update before Theo offers to look back on the week. */
export const LOOK_BACK_DAYS = 7;

/** Messages the coach sees from the one long conversation; the Vision Profile carries the rest. */
export const CONTEXT_MESSAGES = 40;

const block = (title: string, lines: string[]) => `\`\`\`\n# ${title}\n${lines.map((l) => `- ${l}`).join('\n')}\n\`\`\``;

/**
 * Theo's first message of the day, written on the device (no AI call, so it's instant and free).
 * Morning: what's on today. Afternoon/evening: how it went, naming habits not ticked off yet.
 * Once a week (no Vision Profile update for LOOK_BACK_DAYS), it offers a look back instead.
 */
export function dailyOpener(opts: {
  habits: Habit[];
  log: HabitLog;
  profileUpdatedAt: string | null;
  now?: Date;
}): string {
  const now = opts.now ?? new Date();
  const today = dateKey(now);
  const hour = now.getHours();
  const scheduled = opts.habits.filter((h) => isScheduled(h, today));
  const open = scheduled.filter((h) => !opts.log[today]?.[h.id]);
  const names = (hs: Habit[]) => hs.map((h) => h.name).join(', ');

  const updated = opts.profileUpdatedAt ? new Date(opts.profileUpdatedAt).getTime() : NaN;
  const daysSince = Number.isNaN(updated) ? 0 : Math.floor((now.getTime() - updated) / 86_400_000);
  if (daysSince >= LOOK_BACK_DAYS) {
    return [
      `${greeting(hour)} It's been a week since we last looked back. Want to take five minutes to see how the week went and set up the next one?`,
      block('Choices', ["Yes, let's look back", 'Not today, just check in']),
    ].join('\n\n');
  }

  if (hour < 12) {
    const plan = scheduled.length ? ` On your list today: ${names(scheduled)}.` : '';
    return [
      `${greeting(hour)}${plan} What would make today a good day?`,
      block('Choices', scheduled.length ? ["I'm on it", 'Today looks tricky', 'Something else on my mind'] : ['Plan my day with me', 'Something on my mind']),
    ].join('\n\n');
  }

  if (open.length) {
    return [
      `${greeting(hour)} How's today going? Did you get to ${open.length === 1 ? open[0].name : `these: ${names(open)}`}?`,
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

/** Habit ids and statuses from a coach reply's Habit log block (names matched loosely, case ignored). */
export function extractHabitLog(text: string, habits: Habit[]): { id: string; status: LogStatus }[] {
  const match = text.match(HABIT_LOG);
  if (!match) return [];
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const out: { id: string; status: LogStatus }[] = [];
  for (const line of match[1].split('\n')) {
    const m = line.trim().match(/^[-*]\s*(.+?)\s*\|\s*(done|missed)\s*$/i);
    if (!m) continue;
    const name = norm(m[1]);
    const habit = habits.find((h) => norm(h.name) === name) ?? habits.find((h) => norm(h.name).includes(name) || name.includes(norm(h.name)));
    if (habit && !out.some((o) => o.id === habit.id)) out.push({ id: habit.id, status: m[2].toLowerCase() as LogStatus });
  }
  return out;
}

/** The reply without its Habit log block, for the chat view. */
export function withoutHabitLog(text: string): { text: string; hadLog: boolean } {
  const match = text.match(HABIT_LOG);
  return { text: (match ? text.replace(match[0], '') : text).trim(), hadLog: !!match };
}

/** The recent end of the conversation for the coach: at most CONTEXT_MESSAGES, starting with their message. */
export function recentWindow(messages: ChatMessage[]): ChatMessage[] {
  const window = messages.slice(-CONTEXT_MESSAGES);
  const firstUser = window.findIndex((m) => m.role === 'user');
  return firstUser > 0 ? window.slice(firstUser) : window;
}
