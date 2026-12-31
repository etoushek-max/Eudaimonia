import assert from 'node:assert/strict';

import { extractChoices } from '../src/lib/choices';
import {
  CONTEXT_MESSAGES,
  dailyOpener,
  extractCommitments,
  extractHabitLog,
  extractPlanDone,
  newCommitments,
  recentWindow,
  withoutHabitLog,
} from '../src/lib/daily';
import type { PlanItem } from '../src/lib/week';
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
assert.match(week, /It's been a week\. How did it go/);
assert.deepEqual(extractChoices(week)?.options, ['Went well', 'Some of it', 'Not much', 'Not today']);

// Its own weekly timer: a fresh Vision Profile no longer pushes the look-back away…
const due = dailyOpener({
  habits: [walk],
  log: {},
  profileUpdatedAt: recent,
  startedAt: new Date(2026, 11, 1).toISOString(),
  now: evening,
});
assert.match(due, /It's been a week/);
// …and answering one starts the next week.
const answered = dailyOpener({
  habits: [walk],
  log: {},
  profileUpdatedAt: recent,
  startedAt: new Date(2026, 11, 1).toISOString(),
  lookBackAt: new Date(2026, 11, 14).toISOString(),
  now: evening,
});
assert.doesNotMatch(answered, /It's been a week/);

// Habit log from the coach.
const reply = 'Nice work!\n\n```\n# Habit log\n- evening walk | done\n- 3 Minutes Breathing | missed\n- Unknown thing | done\n```';
assert.deepEqual(extractHabitLog(reply, [walk, breathe]), [
  { id: 'h1', status: 'done' },
  { id: 'h2', status: 'missed' },
]);
assert.deepEqual(extractHabitLog('No block here', [walk]), []);
assert.deepEqual(withoutHabitLog(reply), { text: 'Nice work!', hadLog: true, hadCommitments: false });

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
import { dayOf } from '../src/lib/dates';
import { started } from '../src/lib/discipline';
import { LIFE_AREAS } from '../src/lib/life-map';
import { AREAS } from '../src/lib/types';
import { areaProgress, showingUp, theoOnArea, thenVsNow } from '../src/lib/progress';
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

// Commitments: "I'll call Mum tomorrow" becomes a plan item Theo follows up on.
{
  const sat = new Date(2026, 11, 19, 10, 0); // Saturday
  const reply =
    'Love it.\n\n```\n# Commitments\n- tomorrow 18:00 | Call Mum | Relationships\n- today | Book the dentist\n- monday 7:30 | Gym class | Body\n- 2027-03-01 | Too far | Body\n- someday | Never | Body\n- tomorrow | call mum\n```';
  const got = extractCommitments(reply, sat);
  assert.deepEqual(got, [
    { title: 'Call Mum', area: 'Relationships', date: '2026-12-20', time: '18:00' },
    { title: 'Book the dentist', area: 'Other', date: '2026-12-19', time: '' },
    { title: 'Gym class', area: 'Body', date: '2026-12-21', time: '07:30' },
  ]);
  assert.equal(extractCommitments('```\n# Commitments\n- saturday | Run\n```', sat)[0].date, '2026-12-19');
  assert.equal(extractCommitments('no block', sat).length, 0);
  const plan: PlanItem[] = [{ id: 'p1', title: 'call mum', area: 'Relationships', date: '2026-12-20', time: '', done: false }];
  assert.deepEqual(
    newCommitments(got, plan).map((c) => c.title),
    ['Book the dentist', 'Gym class'],
  );
  assert.deepEqual(withoutHabitLog(reply), { text: 'Love it.', hadLog: false, hadCommitments: true });
}

// Plan items ticked from chat ("called Mum"): today's open ones only; habits keep their own names.
{
  const plan: PlanItem[] = [
    { id: 'p1', title: 'Call Mum', area: 'Relationships', date: '2026-12-19', time: '', done: false },
    { id: 'p2', title: 'Call Mum', area: 'Relationships', date: '2026-12-20', time: '', done: false },
    { id: 'p3', title: 'Book dentist', area: 'Other', date: '2026-12-19', time: '', done: true },
  ];
  const log = '```\n# Habit log\n- Call Mum | done\n- Book dentist | done\n- Evening walk | done\n```';
  const walk = { id: 'h9', name: 'Evening walk', area: 'Body' as const, time: '', when: '', tiny: '', obstacle: '', createdAt: '' };
  assert.deepEqual(extractPlanDone(log, plan, [walk], '2026-12-19'), ['p1']);
  assert.deepEqual(extractPlanDone(log.replace('Mum | done', 'Mum | missed'), plan, [], '2026-12-19'), []);
}

// The opener names today's unfinished plan items too.
{
  const evening = new Date(2026, 11, 19, 19, 0);
  const plan: PlanItem[] = [{ id: 'p1', title: 'Call Mum', area: 'Relationships', date: '2026-12-19', time: '', done: false }];
  const text = dailyOpener({ habits: [], log: {}, plan, profileUpdatedAt: new Date(2026, 11, 18).toISOString(), now: evening });
  assert.ok(text.includes('Did you get to Call Mum?'), text);
}

console.log('commitments ok');

// Progress for one life-map area: scores over time, its habits and tasks, and Theo's line.
{
  const map = (scores: Record<string, number>, takenAt: string) => ({ scores, scale: 'potential' as const, focus: ['Body'], whyNow: '', takenAt });
  const walk = { id: 'h1', name: 'Walk', area: 'Body' as const, time: '', when: '', tiny: '', obstacle: '', createdAt: '' };
  const plan: PlanItem[] = [
    { id: 'p1', title: 'Book physio', area: 'Body', date: '2026-12-10', time: '', done: true },
    { id: 'p2', title: 'Buy shoes', area: 'Body', date: '2026-12-22', time: '', done: false },
    { id: 'p3', title: 'Call Mum', area: 'Relationships', date: '2026-12-10', time: '', done: true },
  ];
  const data = {
    lifeMaps: [map({ Body: 4, Career: 5 }, '2026-11-19T00:00:00Z'), map({ Body: 6, Career: 5 }, '2026-12-17T00:00:00Z')],
    habits: [walk],
    log: { '2026-12-15': { h1: 'done' as const }, '2026-12-16': { h1: 'missed' as const }, '2026-12-17': { h1: 'done' as const } },
    plan,
  };
  const body = areaProgress('Body', data, '2026-12-19');
  assert.deepEqual(body.scores.map((s) => s.score), [4, 6]);
  assert.ok(body.focus);
  assert.equal(body.habitsDone, 2);
  assert.deepEqual(body.tasksDone.map((t) => t.id), ['p1']);
  assert.deepEqual(body.tasksAhead.map((t) => t.id), ['p2']);
  assert.equal(theoOnArea('Body', body), "Body has gone from 4 to 6. You've put in 3 steps here so far. Want to work out the next step together?");
  const career = areaProgress('Career', data, '2026-12-19');
  assert.equal(career.habits.length + career.tasksDone.length, 0);
  assert.ok(theoOnArea('Career', career).startsWith('You gave Career a 5 out of 10. Nothing is working on it yet.'));
  console.log('area progress ok');
}

// Habits can be filed under every life-map area, by the same name.
assert.deepEqual([...AREAS].sort(), [...LIFE_AREAS.map((a) => a.name), 'Other'].sort());

// A timestamp's day is the local one, even late in the evening; habits don't count before they existed.
const lateEvening = new Date(2026, 11, 30, 22, 30).toISOString();
assert.equal(dayOf(lateEvening), '2026-12-30');
assert.equal(dayOf('nonsense'), '');
assert.equal(started({ createdAt: lateEvening }, '2026-12-30'), true);
assert.equal(started({ createdAt: lateEvening }, '2026-12-29'), false);
