import assert from 'node:assert/strict';

import { extractChoices } from '../src/lib/choices';
import { CONTEXT_MESSAGES, dailyOpener, extractHabitLog, recentWindow, withoutHabitLog } from '../src/lib/daily';
import type { ChatMessage, Habit } from '../src/lib/types';

const habit = (id: string, name: string, days?: number[]): Habit =>
  ({ id, name, area: 'Body', time: '', when: '', tiny: '', obstacle: '', days }) as Habit;
const walk = habit('h1', 'Evening walk');
const breathe = habit('h2', '3 minutes breathing');
const sundays = habit('h3', 'Long run', [0]);

// A Wednesday.
const morning = new Date(2026, 11, 16, 8, 0);
const evening = new Date(2026, 11, 16, 20, 0);
const recent = new Date(2026, 11, 14).toISOString();

// Morning: today's list (only habits scheduled today) and buttons.
const m = dailyOpener({ habits: [walk, sundays], log: {}, profileUpdatedAt: recent, now: morning });
assert.match(m, /^Morning\. On your list today: Evening walk\./);
assert.doesNotMatch(m, /Long run/);
assert.ok(extractChoices(m));

// Evening: asks about what isn't ticked off yet.
const e1 = dailyOpener({ habits: [walk, breathe], log: { '2026-12-16': { h1: 'done' } }, profileUpdatedAt: recent, now: evening });
assert.match(e1, /Did you get to 3 minutes breathing\?/);
assert.deepEqual(extractChoices(e1)?.options, ['Done', 'Not yet', 'Not today']);
const e2 = dailyOpener({ habits: [walk, breathe], log: {}, profileUpdatedAt: recent, now: evening });
assert.match(e2, /these: Evening walk, 3 minutes breathing/);
const e3 = dailyOpener({ habits: [walk], log: { '2026-12-16': { h1: 'done' } }, profileUpdatedAt: recent, now: evening });
assert.match(e3, /How did today go\?/);

// A week without a Vision Profile update: offer to look back.
const week = dailyOpener({ habits: [walk], log: {}, profileUpdatedAt: new Date(2026, 11, 8).toISOString(), now: evening });
assert.match(week, /looked back/);
assert.equal(extractChoices(week)?.options[0], "Yes, let's look back");

// Habit log from the coach.
const reply = 'Nice work!\n\n```\n# Habit log\n- evening walk | done\n- 3 Minutes Breathing | missed\n- Unknown thing | done\n```';
assert.deepEqual(extractHabitLog(reply, [walk, breathe]), [
  { id: 'h1', status: 'done' },
  { id: 'h2', status: 'missed' },
]);
assert.deepEqual(extractHabitLog('No block here', [walk]), []);
assert.deepEqual(withoutHabitLog(reply), { text: 'Nice work!', hadLog: true });

// Context window: capped, and starts with their message.
const long: ChatMessage[] = Array.from({ length: 100 }, (_, i) => ({
  role: i % 2 ? 'assistant' : 'user',
  content: String(i),
}));
const w = recentWindow(long);
assert.ok(w.length <= CONTEXT_MESSAGES);
assert.equal(w[0].role, 'user');
assert.equal(recentWindow([{ role: 'assistant', content: 'hi' }, { role: 'user', content: 'yo' }]).length, 1);

console.log('daily tests passed');

// Progress helpers live with the other progress code but are tested here with the home screen's.
import { showingUp, thenVsNow } from '../src/lib/progress';
const log = {
  '2026-12-10': { h1: 'done' as const },
  '2026-12-11': { h1: 'done' as const },
  '2026-12-12': { h1: 'done' as const },
  '2026-12-14': { h1: 'missed' as const },
  '2026-12-15': { h1: 'done' as const },
  '2026-12-16': { h1: 'done' as const },
};
assert.deepEqual(showingUp(log, new Date(2026, 11, 16, 9)), { streak: 2, best: 3, total: 5 });
// Today not done yet: yesterday's streak still counts.
assert.deepEqual(showingUp(log, new Date(2026, 11, 17, 9)).streak, 2);
assert.equal(showingUp(log, new Date(2026, 11, 19)).streak, 0);
assert.deepEqual(thenVsNow({ Body: 4, Money: 6 }, { Body: 6, Money: 5, Career: 3 }), [
  { key: 'Body', then: 4, now: 6, change: 2 },
  { key: 'Money', then: 6, now: 5, change: -1 },
]);
console.log('progress helper tests passed');
