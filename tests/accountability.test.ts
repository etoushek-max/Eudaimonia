// Run: npx tsx tests/accountability.test.ts
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

import {
  addDays,
  buddyText,
  commitmentsOn,
  habitKey,
  history,
  ladder,
  localClock,
  MAX_SMS_PER_DAY,
  nameFromProfile,
  normalizePhone,
  nudgeText,
  planActions,
  quietAt,
  smsIntent,
  supportLevel,
  type AccountabilityInput,
  type NudgeEvent,
} from '../src/lib/accountability';
import { DEFAULT_REMINDERS, planReminders } from '../src/lib/reminders';
import type { Habit, HabitLog } from '../src/lib/types';
import { twiml, validTwilioSignature } from '../src/server/sms';
import type { PlanItem } from '../src/lib/week';

const TZ = 'America/Toronto';
// Toronto is UTC-5 in December: local HH:MM -> a UTC Date on 2026-12-14 (a Monday).
const at = (hhmm: string, date = '2026-12-14') => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)), h + 5, m));
};
const today = '2026-12-14';

const gym: Habit = {
  id: 'gym',
  name: 'Gym',
  area: 'Body',
  time: '18:00',
  when: 'straight from work',
  tiny: 'put on gym clothes',
  obstacle: 'tired',
  createdAt: '2026-11-01T00:00:00Z',
};

const base = (over: Partial<AccountabilityInput> = {}): AccountabilityInput => ({
  now: at('18:00'),
  timeZone: TZ,
  habits: [gym],
  plan: [],
  log: {},
  events: [],
  quietStart: '22:00',
  quietEnd: '07:00',
  sms: true,
  buddy: false,
  buddyAfterMisses: 3,
  push: true,
  ...over,
});
const ev = (commitment: string, step: string, hhmm: string, date = today, extra: Partial<NudgeEvent> = {}): NudgeEvent => ({
  commitment,
  step,
  channel: 'push',
  createdAt: at(hhmm, date).toISOString(),
  ...extra,
});
const logDays = (status: 'done' | 'missed', n: number): HabitLog =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [addDays(today, -(i + 1)), { gym: status }]));

// Time
assert.deepEqual(localClock(TZ, at('18:05')), { date: today, minutes: 18 * 60 + 5 });
assert.deepEqual(localClock('Not/AZone', new Date(Date.UTC(2026, 11, 14, 3, 0))), { date: today, minutes: 180 });
assert.equal(addDays('2026-12-31', 1), '2027-01-01');
assert.equal(quietAt(23 * 60, '22:00', '07:00'), true);
assert.equal(quietAt(6 * 60 + 59, '22:00', '07:00'), true);
assert.equal(quietAt(7 * 60, '22:00', '07:00'), false);

// Ladder: more support = earlier and closer to the time; no texts without consent.
assert.deepEqual(ladder(0, true).map((r) => r.step), ['start']);
assert.deepEqual(ladder(1, true).map((r) => r.step), ['start', 'follow', 'sms']);
assert.deepEqual(ladder(3, true).map((r) => r.offset), [-60, -15, 0, 20, 45]);
assert.ok(ladder(3, false).every((r) => r.channel === 'push'));

// Support level from history.
assert.equal(supportLevel([]), 1);
assert.equal(supportLevel(['done', 'missed']), 2);
assert.equal(supportLevel(['done', 'missed', 'missed']), 3);
assert.equal(supportLevel(['done', 'done', 'done', 'done', 'missed', 'done', 'done']), 0);
assert.deepEqual(history(gym, today, logDays('missed', 2), []), ['missed', 'missed']);
// No response by the end of the window counts as a miss.
assert.deepEqual(history(gym, today, {}, [ev(habitKey('gym', addDays(today, -1)), 'expired', '21:00', addDays(today, -1))]), ['missed']);

// Commitments: only things with a time, on their days.
const plan: PlanItem[] = [
  { id: 'p1', title: 'Call Mum', area: 'Relationships', date: today, time: '19:30', done: false },
  { id: 'p2', title: 'Groceries', area: 'Other', date: today, time: '', done: false },
];
assert.deepEqual(commitmentsOn(today, [gym, { ...gym, id: 'x', time: '' }], plan).map((c) => c.key), ['habit:gym:2026-12-14', 'plan:p1']);
assert.equal(commitmentsOn(today, [{ ...gym, days: [2] }], []).length, 0); // Tuesdays only

// Normal day: a push at the time.
let a = planActions(base());
assert.equal(a.length, 1);
assert.equal(a[0].step, 'start');
assert.equal(a[0].channel, 'push');
// Already sent: nothing again.
assert.equal(planActions(base({ events: [ev(habitKey('gym', today), 'start', '18:00')] })).length, 0);
// Follow-up at +30, then a text at +60.
assert.equal(planActions(base({ now: at('18:31') }))[0].step, 'follow');
a = planActions(base({ now: at('19:02') }));
assert.equal(a[0].step, 'sms');
assert.equal(a[0].channel, 'sms');
// No consent, no text.
assert.equal(planActions(base({ now: at('19:02'), sms: false })).length, 0);
// Stale: a tick 20 minutes late doesn't send the 18:00 nudge.
assert.equal(planActions(base({ now: at('18:20') })).length, 0);
// Done (in the app, or by reply) stops everything.
assert.equal(planActions(base({ now: at('18:31'), log: { [today]: { gym: 'done' } } })).length, 0);
assert.equal(planActions(base({ now: at('19:02'), events: [ev(habitKey('gym', today), 'done', '18:40', today, { channel: 'app' })] })).length, 0);

// Missed last time: a heads-up an hour before.
assert.equal(planActions(base({ now: at('17:00'), log: logDays('missed', 1) }))[0].step, 'pre');
// Missed twice: closer to the time.
assert.equal(planActions(base({ now: at('17:46'), log: logDays('missed', 2) }))[0].step, 'pre2');
assert.equal(planActions(base({ now: at('18:21'), log: logDays('missed', 2) }))[0].step, 'follow');
// Sticking: only the one nudge.
const sticking = { ...logDays('done', 7) };
assert.equal(planActions(base({ now: at('18:31'), log: sticking })).length, 0);

// Snooze: skip the follow-up until the snooze ends, then one nudge.
const snoozed = [ev(habitKey('gym', today), 'start', '18:00'), ev(habitKey('gym', today), 'snooze:1', '18:05', today, { channel: 'app', detail: { until: 18 * 60 + 45 } })];
assert.equal(planActions(base({ now: at('18:31'), events: snoozed })).length, 0);
assert.equal(planActions(base({ now: at('18:46'), events: snoozed }))[0].step, 'after-snooze:1');

// Quiet hours: nothing in them.
const late = { ...gym, time: '22:30' };
assert.equal(planActions(base({ habits: [late], now: at('22:30') })).length, 0);

// No response for 3 hours: recorded as a miss (only when we were following it).
assert.equal(planActions(base({ now: at('21:05') })).length, 0);
a = planActions(base({ now: at('21:05'), events: [ev(habitKey('gym', today), 'start', '18:00')] }));
assert.deepEqual(a.map((x) => [x.kind, x.step]), [['expire', 'expired']]);

// Text cap per day.
const smsToday = Array.from({ length: MAX_SMS_PER_DAY }, (_, i) => ev(`plan:x${i}`, 'sms', '09:00', today, { channel: 'sms' }));
assert.equal(planActions(base({ now: at('19:02'), events: smsToday })).length, 0);

// Repeated misses: offer a Regroup, once.
a = planActions(base({ now: at('12:00'), log: logDays('missed', 3) }));
assert.deepEqual(a.map((x) => x.kind), ['regroup']);
assert.equal(planActions(base({ now: at('12:00'), log: logDays('missed', 3), events: [ev(`regroup:gym:${addDays(today, -2)}`, 'push', '12:00', addDays(today, -2))] })).length, 0);
// While cooling after a Regroup offer: no harder push, no texts.
const cooled = planActions(base({ now: at('17:00'), log: logDays('missed', 3), events: [ev(`regroup:gym:${addDays(today, -1)}`, 'push', '12:00', addDays(today, -1))] }));
assert.equal(cooled.length, 0); // level capped at 1: no 'pre' an hour before
assert.equal(planActions(base({ now: at('19:02'), log: logDays('missed', 3), events: [ev(`regroup:gym:${addDays(today, -1)}`, 'push', '12:00', addDays(today, -1))] })).length, 0);

// Buddy: heads-up on the start nudge one miss before the line…
a = planActions(base({ buddy: true, log: logDays('missed', 2), events: [ev('regroup:gym:2026-12-13', 'push', '12:00', '2026-12-13')] }));
assert.equal(a[0].headsUp, true);
assert.match(nudgeText(a[0], 'Sam').body, /let Sam know/);
// …and one text when today's miss crosses it.
const missedToday = { ...logDays('missed', 2), [today]: { gym: 'missed' as const } };
a = planActions(base({ now: at('20:00'), buddy: true, log: missedToday, events: [ev('regroup:gym:2026-12-13', 'push', '12:00', '2026-12-13')] }));
assert.deepEqual(a.map((x) => x.kind), ['buddy']);
// Not again within the week, and never without the buddy's own YES.
assert.equal(
  planActions(base({ now: at('20:00'), buddy: true, log: missedToday, events: [ev('regroup:gym:2026-12-13', 'push', '12:00', '2026-12-13'), ev('buddy:gym:2026-12-11', 'sms', '20:00', '2026-12-11')] })).length,
  0,
);
assert.equal(planActions(base({ now: at('20:00'), buddy: false, log: missedToday, events: [ev('regroup:gym:2026-12-13', 'push', '12:00', '2026-12-13')] })).length, 0);

// Words
assert.match(nudgeText(planActions(base({ now: at('19:02') }))[0]).body, /Reply DONE, LATER or SKIP/);
assert.match(buddyText('Sam', 'Ethan', null), /their goal/);
assert.doesNotMatch(buddyText('Sam', 'Ethan', null), /Gym/);
assert.equal(nameFromProfile('# Vision Profile — Ethan\nLast updated'), 'Ethan');
assert.equal(nameFromProfile('# Vision Profile — <name>'), null);

// Replies
assert.equal(smsIntent('Done!'), 'done');
assert.equal(smsIntent('✅'), 'done');
assert.equal(smsIntent('later'), 'later');
assert.equal(smsIntent('skip today'), 'skip');
assert.equal(smsIntent('STOP'), 'stop');
assert.equal(smsIntent('yes'), 'yes');
assert.equal(smsIntent('honestly I want to die'), 'crisis');
assert.equal(smsIntent('what?'), 'other');

// Phones
assert.equal(normalizePhone('(416) 555-0123'), '+14165550123');
assert.equal(normalizePhone('+44 7700 900123'), '+447700900123');
assert.equal(normalizePhone('123'), null);

// Local reminders step aside for anything the server nudges (no doubles), but keep the check-in.
const local = (serverNudges: boolean) =>
  planReminders({
    settings: { ...DEFAULT_REMINDERS, enabled: true, habitNudges: true },
    habits: [gym],
    log: {},
    plan,
    lines: null,
    answered: new Set(),
    now: new Date(2026, 11, 14, 8, 0),
    serverNudges,
  }).filter((r) => r.at.getDate() === 14 && r.kind !== 'checkin');
assert.deepEqual(local(false).map((r) => r.id).sort(), ['habit-gym-2026-12-14', 'plan-p1', 'plan-p2']);
assert.deepEqual(local(true).map((r) => r.id), ['plan-p2']); // only the task with no set time

// Twilio webhook signatures.
void (async () => {
  process.env.TWILIO_AUTH_TOKEN = 'test-token-123';
  const url = 'https://eudaimonia.expo.app/api/sms';
  const params = { From: '+14165550123', Body: 'done', To: '+15555550100' };
  const signed = createHmac('sha1', 'test-token-123')
    .update(url + Object.keys(params).sort().map((k) => k + params[k as keyof typeof params]).join(''))
    .digest('base64');
  assert.equal(await validTwilioSignature(url, params, signed), true);
  assert.equal(await validTwilioSignature(url, { ...params, Body: 'skip' }, signed), false);
  assert.equal(await validTwilioSignature(url, params, null), false);
  const xml = await twiml('Tom & <Jerry>').text();
  assert.match(xml, /<Message>Tom &amp; &lt;Jerry&gt;<\/Message>/);
  console.log('accountability tests passed');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
