// Run: npx tsx tests/reminders.test.ts
import assert from 'node:assert/strict';

import { buildBrief, briefText, parseBrief } from '../src/lib/reminder-brief';
import {
  DEFAULT_REMINDERS,
  followUp,
  ignoredCheckins,
  inQuietHours,
  isSticking,
  linesKey,
  MAX_PER_DAY,
  parseReminderLines,
  parseReminderSettings,
  planReminders,
  type ReminderLines,
} from '../src/lib/reminders';
import { dateKey, lastNDays } from '../src/lib/dates';
import { EMPTY_DATA, type Habit, type HabitLog } from '../src/lib/types';
import type { PlanItem } from '../src/lib/week';
import { parseReply } from '../src/server/reminders';

// A Monday morning.
const now = new Date(2026, 11, 7, 8, 0);
const today = dateKey(now);
const tomorrow = dateKey(new Date(2026, 11, 8));
const habit = (over: Partial<Habit> = {}): Habit => ({
  id: 'h1',
  name: 'Walk 15 minutes',
  area: 'Body',
  time: '07:30',
  when: 'after school drop-off',
  tiny: 'walk to the corner',
  obstacle: '',
  createdAt: '2026-11-01T00:00:00Z',
  ...over,
});
const on = { ...DEFAULT_REMINDERS, enabled: true };
const base = { settings: on, habits: [habit()], log: {} as HabitLog, plan: [] as PlanItem[], lines: null, answered: new Set<string>([today]), now };

// Settings: validated, defaults fill the gaps.
assert.equal(parseReminderSettings(null), null);
assert.deepEqual(parseReminderSettings({}), DEFAULT_REMINDERS);
const odd = parseReminderSettings({ enabled: true, checkinTime: '25:00', checkins: 'hourly', discreet: 'yes' })!;
assert.equal(odd.enabled, true);
assert.equal(odd.checkinTime, '20:00');
assert.equal(odd.checkins, 'daily');
assert.equal(odd.discreet, false);

// Off means nothing scheduled.
assert.deepEqual(planReminders({ ...base, settings: DEFAULT_REMINDERS }), []);

// Default: one evening check-in a day for 7 days, none for today once they've checked in.
let r = planReminders(base);
assert.equal(r.filter((x) => x.kind === 'checkin').length, 6);
assert.ok(!r.some((x) => x.id === `checkin-${today}`));
assert.equal(r[0].at.getHours(), 20);
assert.equal(r[0].url, '/');
// Not checked in yet today: today's is included.
r = planReminders({ ...base, answered: new Set([dateKey(new Date(2026, 11, 6))]) });
assert.equal(r.filter((x) => x.kind === 'checkin').length, 7);
// No habits yet: no check-ins.
assert.equal(planReminders({ ...base, habits: [] }).length, 0);

// Frequency is a ceiling.
assert.equal(planReminders({ ...base, settings: { ...on, checkins: 'off' } }).length, 0);
const weekdays = planReminders({ ...base, settings: { ...on, checkins: 'weekdays' } });
assert.ok(weekdays.every((x) => x.at.getDay() >= 1 && x.at.getDay() <= 5));
assert.equal(planReminders({ ...base, settings: { ...on, checkins: 'every-other-day' } }).length, 3);

// Back off after 3 ignored check-ins: every other day.
assert.equal(ignoredCheckins(new Set(), now), 3);
assert.equal(ignoredCheckins(new Set([lastNDays(2, now)[0]]), now), 0);
r = planReminders({ ...base, answered: new Set() });
assert.equal(r.filter((x) => x.kind === 'checkin').length, 3);
// Checked in today, or new to the app: no back-off.
assert.equal(ignoredCheckins(new Set([today]), now), 0);
r = planReminders({ ...base, answered: new Set(), habits: [habit({ createdAt: '2026-12-06T09:00:00Z' })] });
assert.equal(r.filter((x) => x.kind === 'checkin').length, 7);

// Habit nudges are opt-in, at the habit's time, quoting their plan; skipped once logged today.
assert.ok(!base.habits.some(() => planReminders(base).some((x) => x.kind === 'habit')));
const nudgeOn = { ...on, habitNudges: true };
r = planReminders({ ...base, settings: nudgeOn });
const walk = r.find((x) => x.kind === 'habit')!;
assert.equal(walk.at.getHours(), 7);
assert.equal(walk.at.getMinutes(), 30);
assert.equal(dateKey(walk.at), tomorrow); // today's 07:30 has passed
assert.match(walk.body, /after school drop-off/);
r = planReminders({ ...base, settings: nudgeOn, now: new Date(2026, 11, 7, 6, 0), log: { [today]: { h1: 'done' } } });
assert.ok(!r.some((x) => x.id === `habit-h1-${today}`));
// Only on its days, and not without a time.
r = planReminders({ ...base, settings: nudgeOn, habits: [habit({ days: [3] })] });
assert.ok(r.filter((x) => x.kind === 'habit').every((x) => x.at.getDay() === 3));
assert.ok(!planReminders({ ...base, settings: nudgeOn, habits: [habit({ time: '' })] }).some((x) => x.kind === 'habit'));

// Fade as habits stick: done 5 of the last 7 → no more nudges.
const stuck: HabitLog = Object.fromEntries(lastNDays(8, now).slice(0, 7).slice(2).map((k) => [k, { h1: 'done' }]));
assert.equal(isSticking(habit(), stuck, now), true);
assert.equal(isSticking(habit(), {}, now), false);
assert.ok(!planReminders({ ...base, settings: nudgeOn, log: stuck }).some((x) => x.kind === 'habit'));

// Plan items: at their time, or 9am; done ones skipped.
const task = (over: Partial<PlanItem> = {}): PlanItem => ({
  id: 'p1',
  title: 'Call Mum',
  area: 'Relationships',
  date: tomorrow,
  time: '18:00',
  done: false,
  ...over,
});
r = planReminders({ ...base, plan: [task(), task({ id: 'p2', title: 'Book physio', time: '' }), task({ id: 'p3', done: true })] });
const call = r.find((x) => x.id === 'plan-p1')!;
assert.equal(call.at.getHours(), 18);
assert.equal(call.title, 'Call Mum');
assert.equal(r.find((x) => x.id === 'plan-p2')!.title, 'Today: Book physio');
assert.equal(r.find((x) => x.id === 'plan-p2')!.at.getHours(), 9);
assert.ok(!r.some((x) => x.id === 'plan-p3'));

// The coach's words and touchpoints are used; quiet hours and the daily cap still win.
const lines: ReminderLines = {
  writtenAt: now.toISOString(),
  key: '',
  checkins: ['How did the walk feel today?'],
  habits: { h1: ['School run done — corner walk?'] },
  plan: { p1: 'Mum will love hearing from you.' },
  nudges: [
    { date: tomorrow, time: '12:30', text: 'Two walks this week already.', why: 'Naming real progress.' },
    { date: dateKey(new Date(2026, 11, 9)), time: '23:00', text: 'Late one', why: '' },
  ],
};
r = planReminders({ ...base, settings: nudgeOn, plan: [task()], lines });
// A day with a planned task asks about it by name; other days use the coach's words.
assert.equal(r.find((x) => x.id === `checkin-${tomorrow}`)!.body, "Today's plan: Call Mum. Did it happen?");
assert.equal(r.filter((x) => x.kind === 'checkin')[1].body, 'How did the walk feel today?');
assert.equal(r.find((x) => x.kind === 'habit')!.body, 'School run done — corner walk?');
assert.equal(r.find((x) => x.id === 'plan-p1')!.body, 'Mum will love hearing from you.');
const coach = r.filter((x) => x.kind === 'coach');
assert.equal(coach.length, 1); // the 23:00 one is in quiet hours
assert.equal(coach[0].url, '/');
assert.ok(!planReminders({ ...base, settings: { ...on, coachNudges: false }, lines }).some((x) => x.kind === 'coach'));

const busy = Array.from({ length: 8 }, (_, i) => task({ id: `t${i}`, title: `Task ${i}` }));
r = planReminders({ ...base, plan: busy, lines });
assert.equal(r.filter((x) => dateKey(x.at) === tomorrow).length, MAX_PER_DAY);
assert.ok(r.some((x) => x.id === `checkin-${tomorrow}`)); // check-in has priority

// Discreet: no details, and no coach nudges.
r = planReminders({ ...base, settings: { ...nudgeOn, discreet: true }, plan: [task()], lines });
assert.ok(r.every((x) => x.title === 'Eudaimonia' && !/Mum|walk/i.test(x.body)));
assert.ok(!r.some((x) => x.kind === 'coach'));

// Sorted, and never in the past.
assert.ok(r.every((x, i) => x.at > now && (i === 0 || x.at >= r[i - 1].at)));

assert.equal(inQuietHours('23:00', '22:00', '07:00'), true);
assert.equal(inQuietHours('06:59', '22:00', '07:00'), true);
assert.equal(inQuietHours('07:00', '22:00', '07:00'), false);
assert.equal(inQuietHours('13:00', '12:00', '14:00'), true);

// Lines from the model are validated: unknown ids, bad dates, long or odd text.
const known = { habitIds: ['h1'], planIds: ['p1'], from: today, to: dateKey(new Date(2026, 11, 13)) };
const parsed = parseReminderLines(
  {
    checkins: ['ok', 5, 'x'.repeat(500), 'line\nbreak'],
    habits: { h1: ['a'], hacker: ['b'] },
    plan: { p1: 'c', p9: 'd' },
    nudges: [
      { date: tomorrow, time: '12:00', text: 'fine', why: 'because' },
      { date: '2027-01-01', time: '12:00', text: 'too far' },
      { date: tomorrow, time: 'noon', text: 'bad time' },
      { date: tomorrow, time: '13:00', text: '' },
      { date: tomorrow, time: '14:00', text: '2' },
      { date: tomorrow, time: '15:00', text: '3' },
      { date: tomorrow, time: '16:00', text: '4' },
    ],
  },
  known,
);
assert.equal(parsed.checkins.length, 3);
assert.equal(parsed.checkins[1].length, 140);
assert.equal(parsed.checkins[2], 'line break');
assert.deepEqual(Object.keys(parsed.habits), ['h1']);
assert.deepEqual(Object.keys(parsed.plan), ['p1']);
assert.equal(parsed.nudges.length, 3);
assert.equal(parsed.nudges[0].why, 'because');
assert.deepEqual(parseReminderLines('nonsense', known).nudges, []);

// Lines are rewritten when habits or the coming plan change (not when a task is ticked off).
const k1 = linesKey([habit()], [task()], today);
assert.notEqual(k1, linesKey([habit({ time: '08:00' })], [task()], today));
assert.notEqual(k1, linesKey([habit()], [task({ time: '19:00' })], today));
assert.equal(k1, linesKey([habit()], [task({ done: true })], today));

// The brief sent to the server: built from app data, validated there.
const data = {
  ...EMPTY_DATA,
  habits: [habit()],
  plan: [task(), task({ id: 'old', date: '2026-11-01' })],
  lifeMaps: [{ scores: { Body: 4 }, focus: ['Body'], whyNow: 'More energy for my kids.', takenAt: '' }],
};
const brief = buildBrief(data, on, now);
assert.equal(brief.today, today);
assert.deepEqual(brief.plan.map((p) => p.id), ['p1']);
assert.deepEqual(parseBrief(JSON.parse(JSON.stringify(brief))), brief);
assert.equal(parseBrief({ ...brief, today: 'tomorrow' }), null);
assert.equal(parseBrief({ ...brief, habits: Array(20).fill(brief.habits[0]) }), null);
assert.equal(parseBrief({ ...brief, plan: [{ id: 'x', title: 'y', date: 'soon' }] }), null);
assert.equal(parseBrief({ ...brief, why: 'w'.repeat(5000) })!.why.length, 1000);
const text = briefText(brief);
assert.match(text, /id h1: Walk 15 minutes/);
assert.match(text, /their plan: "after school drop-off"/);
assert.match(text, /More energy for my kids/);

// The server pulls JSON out of a wrapped reply and checks it against the brief.
const reply = parseReply(
  'Sure!\n```json\n{"checkins": ["How was today?"], "plan": {"p1": "Call her", "zzz": "no"}, "nudges": []}\n```',
  brief,
);
assert.deepEqual(reply.checkins, ['How was today?']);
assert.deepEqual(reply.plan, { p1: 'Call her' });
assert.deepEqual(parseReply('not json', brief).checkins, []);

console.log('reminders tests passed');

// Follow-ups: the evening check-in names what they planned or promised that day, even with no habits.
assert.equal(followUp([]), '');
assert.equal(followUp(['Call Mum']), "Today's plan: Call Mum. Did it happen?");
assert.equal(followUp(['Call Mum', 'Book dentist']), "Today's plan: Call Mum, Book dentist. How did it go?");
assert.ok(followUp(Array(9).fill('x'.repeat(30))).startsWith('You had 9 things'));
const promise: PlanItem = { id: 'c1', title: 'Call Mum', area: 'Relationships', date: tomorrow, time: '', done: false };
const followed = planReminders({ ...base, habits: [], plan: [promise] });
const tomorrowCheckin = followed.find((x) => x.id === `checkin-${tomorrow}`)!;
assert.equal(tomorrowCheckin.body, "Today's plan: Call Mum. Did it happen?");
assert.equal(tomorrowCheckin.title, 'Theo');
assert.equal(followed.filter((x) => x.kind === 'checkin').length, 1); // no habits: only the day with a promise
assert.ok(!planReminders({ ...base, habits: [], plan: [{ ...promise, done: true }] }).some((x) => x.kind === 'checkin'));
const discreet = planReminders({ ...base, habits: [], plan: [promise], settings: { ...on, discreet: true } });
assert.equal(discreet.find((x) => x.kind === 'checkin')!.body, 'Your check-in is ready.');

console.log('follow-ups ok');
