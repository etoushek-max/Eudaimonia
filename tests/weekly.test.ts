// Run: npx tsx tests/weekly.test.ts
// Follow-through, progress over time, "Where to start", re-rating parts, and full wheel labels.
import assert from 'node:assert/strict';

import { applyRerate, extractRerate, rerateAnswer, withoutRerate, type AreaDetail } from '../src/lib/area-detail';
import { byMonth, byWeek, followThrough, followThroughSummary, overTime, weekOverWeek } from '../src/lib/discipline';
import { wheelLabel, type LifeMap } from '../src/lib/life-map';
import { startingSteps, STEP_IDEAS, stepPrompt } from '../src/lib/starting-steps';
import { AREA_PARTS } from '../src/lib/area-detail';
import type { Habit } from '../src/lib/types';
import type { PlanItem } from '../src/lib/week';

// Wednesday 16 Dec 2026, evening.
const now = new Date(2026, 11, 16, 20, 0);
const gym: Habit = { id: 'g', name: 'Gym', area: 'Body', time: '18:00', days: [1, 3, 5], when: '', tiny: '', obstacle: '', createdAt: '2026-11-01T00:00:00Z' };
const walk: Habit = { id: 'w', name: 'Walk', area: 'Body', time: '', when: '', tiny: '', obstacle: '', createdAt: '2026-12-15T00:00:00Z' };
const plan: PlanItem[] = [
  { id: 'p1', title: 'Call Mum', area: 'Relationships', date: '2026-12-14', time: '', done: true },
  { id: 'p2', title: 'Book dentist', area: 'Body', date: '2026-12-17', time: '', done: false }, // tomorrow: not counted yet
];
const log = { '2026-12-14': { g: 'done' as const }, '2026-12-15': { w: 'done' as const }, '2026-12-16': { g: 'missed' as const } };
const data = { habits: [gym, walk], log, plan };

// This week so far (Mon 14 – Wed 16): gym Mon done, Wed missed; walk from Tue: Tue done, Wed not; Call Mum done.
const week = followThrough(data, ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'], 'this', '2026-12-16');
assert.deepEqual(week.habits.map((h) => [h.name, h.done, h.planned]), [
  ['Gym', 1, 2],
  ['Walk', 1, 2],
]);
assert.equal(week.tasksDone, 1);
assert.equal(week.tasksPlanned, 1);
assert.equal(week.rate, 3 / 5);

assert.equal(byWeek(data, 8, now).length, 8);
assert.equal(byWeek(data, 8, now).at(-1)!.start, '2026-12-14');
assert.equal(byMonth(data, 6, now).at(-1)!.start, '2026-12-01');
assert.equal(byWeek({ habits: [], log: {}, plan: [] }, 4, now)[0].rate, null);

const summary = followThroughSummary(data, now);
assert.match(summary, /This week so far: Gym 1\/2, Walk 1\/2, one-off tasks 1\/1 — 60%/);
assert.match(summary, /Weekly trend/);

// Over time: life-map scores and pulse carry forward to each period's end.
const map1: LifeMap = { scores: { Body: 4, Money: 3 }, scale: 'potential', focus: ['Body', 'Money'], whyNow: '', takenAt: '2026-11-20T10:00:00Z' };
const map2: LifeMap = { ...map1, scores: { Body: 6, Money: 3 }, takenAt: '2026-12-15T10:00:00Z' };
const t = overTime({ ...data, lifeMaps: [map1, map2], pulses: [] }, 'week', now);
assert.equal(t.labels.length, 8);
assert.deepEqual(t.areas.map((a) => a.area), ['Body', 'Money']);
assert.equal(t.areas[0].values.at(-1), 6);
assert.equal(t.areas[0].values.at(-2), 4);
assert.equal(t.areas[0].values[0], null); // before the first map
assert.ok(t.pulse.every((p) => p === null));

// Where to start: the part that matters most first, then the lowest; parts at 9–10 left out.
const body: AreaDetail = {
  area: 'Body',
  scores: { Sleep: 3, Eating: 9, Movement: 2, Energy: 5 },
  own: [],
  mostImportant: 'Energy',
  why: '',
  takenAt: '2026-12-15T10:05:00Z',
};
const steps = startingSteps(map2, [body]);
assert.deepEqual(steps.map((a) => [a.area, a.zoomed]), [
  ['Body', true],
  ['Money', false],
]);
assert.deepEqual(steps[0].steps.map((s) => s.part), ['Energy', 'Movement']);
assert.match(stepPrompt(steps[0].steps[0]), /start on energy in Body \(I rated it 5\/10\)/);
// Every suggested part has a first step.
for (const p of Object.values(AREA_PARTS).flat()) assert.ok(STEP_IDEAS[p], `step idea for ${p}`);

// Re-rating in the weekly check-in.
const reply = 'How has it moved?\n\n```\n# Rerate\n- Body | Sleep\n- body | movement\n- Body | Flying\n- Money | Saving\n```';
const items = extractRerate(reply, [body]);
assert.deepEqual(items, [
  { area: 'Body', part: 'Sleep', last: 3 },
  { area: 'Body', part: 'Movement', last: 2 },
]);
assert.equal(withoutRerate(reply), 'How has it moved?');
const fresh = applyRerate([body], [
  { area: 'Body', part: 'Sleep', score: 5 },
  { area: 'Body', part: 'Movement', score: 2 },
], now);
assert.equal(fresh.length, 1);
assert.deepEqual(fresh[0].scores, { Sleep: 5, Eating: 9, Movement: 2, Energy: 5 });
assert.equal(fresh[0].mostImportant, 'Energy');
assert.equal(rerateAnswer(items, { 'Body|Sleep': 5, 'Body|Movement': 2 }), 'Where my parts are now: Sleep (Body) 5, was 3; Movement (Body) 2, same.');

// Week over week: this week so far next to last week, habit by habit, and parts as of last Sunday vs now.
const lastWeekBody: AreaDetail = { ...body, scores: { ...body.scores, Sleep: 2 }, takenAt: '2026-12-09T10:00:00Z' };
const wow = weekOverWeek({ ...data, lifeMaps: [map2], areaDetails: [lastWeekBody, body] }, now);
assert.equal(wow.thisWeek.start, '2026-12-14');
assert.equal(wow.lastWeek.start, '2026-12-07');
assert.deepEqual(wow.habits.find((h) => h.name === 'Gym'), { name: 'Gym', last: { done: 0, planned: 3 }, now: { done: 1, planned: 2 } });
assert.deepEqual(wow.habits.find((h) => h.name === 'Walk')?.last, null); // started this week
assert.deepEqual(wow.parts.find((p) => p.part === 'Sleep'), { area: 'Body', part: 'Sleep', last: 2, now: 3 });

// Full names on the wheel, wrapped onto two lines where needed.
assert.deepEqual(wheelLabel('Body'), ['Body']);
assert.deepEqual(wheelLabel('Purpose & spirituality'), ['Purpose &', 'spirituality']);
assert.deepEqual(wheelLabel('Contribution & service'), ['Contribution &', 'service']);
assert.deepEqual(wheelLabel('Mental health'), ['Mental health']);
assert.deepEqual(wheelLabel('My side business project'), ['My side', 'business proj…']);

console.log('weekly tests passed');
