// Run: npx tsx tests/sync.test.ts
import assert from 'node:assert/strict';

import {
  appDataToRows,
  apply,
  diff,
  emptyTables,
  isEmptyChanges,
  isEmptyTables,
  normalize,
  reconcile,
  rowsToAppData,
  type Tables,
} from '../src/lib/sync';
import { EMPTY_DATA, type AppData } from '../src/lib/types';

const data: AppData = {
  ...EMPTY_DATA,
  profile: '# Vision\nBe present.',
  profileUpdatedAt: '2026-12-01T09:00:00.000Z',
  consent: { termsVersion: '2026-11-30', agreedAt: '2026-12-01T08:00:00.000Z' },
  tourDoneAt: '2026-12-01T10:00:00.000Z',
  influences: { ratings: { stoics: 'love' }, own: [], others: '', tone: 'gentle', takenAt: '2026-12-01T08:30:00.000Z' },
  habits: [
    { id: 'h1', name: 'Walk', area: 'Body', time: '07:00', when: 'after coffee', tiny: '5 min', obstacle: 'rain', createdAt: '2026-12-01T09:00:00.000Z' },
    { id: 'h2', name: 'Phone away', area: 'Time & attention', time: '', days: [1, 3], when: 'at dinner', tiny: 'drawer', obstacle: '', nextStep: 'all evening', createdAt: '2026-12-02T09:00:00.000Z' },
  ],
  log: { '2026-12-02': { h1: 'done', h2: 'missed' }, '2026-12-03': { h1: 'done' } },
  coachThread: [
    { role: 'user', content: "I've filled in my life map." },
    { role: 'assistant', content: [{ type: 'text', text: 'Welcome.' }] },
  ],
  checkins: { '2026-12-03': [{ role: 'user', content: 'Walked!' }] },
  lifeMaps: [
    { scores: { Body: 4, Career: 8, Money: 5 }, scale: 'potential', focus: ['Body'], whyNow: 'Energy', takenAt: '2026-12-01T08:45:00.000Z' },
  ],
  areaDetails: [
    { area: 'Body', scores: { Sleep: 3 }, own: [], mostImportant: 'Sleep', why: '', takenAt: '2026-12-02T08:00:00.000Z' },
  ],
  pulses: [
    { scores: { purpose: 5, growth: 6, relationships: 7, selfAcceptance: 4, autonomy: 6, dailyLife: 5 }, comment: '', takenAt: '2026-12-01T09:10:00.000Z' },
  ],
  plan: [{ id: 'p1', title: 'Book physio', area: 'Body', date: '2026-12-04', time: '10:00', done: false }],
};

// Round trip: rows rebuild exactly the same app data.
const rows = appDataToRows(data);
assert.deepEqual(rowsToAppData(rows), data);
assert.deepEqual(rowsToAppData(appDataToRows(EMPTY_DATA)), EMPTY_DATA);
assert.ok(isEmptyTables(appDataToRows(EMPTY_DATA)));

// Rows carry the queryable columns.
assert.equal(rows.habits.h2.name, 'Phone away');
assert.equal(rows.habit_logs['2026-12-02|h2'].status, 'missed');
assert.equal(rows.messages['coach|00001'].role, 'assistant');
assert.equal(rows.messages['checkin:2026-12-03|00000'].thread, 'checkin:2026-12-03');
assert.equal(rows.user_state.me.vision_profile, '# Vision\nBe present.');
assert.equal(rows.user_state.me.tone, 'gentle');
assert.deepEqual(rows.life_maps['2026-12-01T08:45:00.000Z'].focus, ['Body']);
assert.equal(rows.plan_items.p1.day, '2026-12-04');

// Bad dates never reach Postgres as timestamps.
const odd = appDataToRows({ ...EMPTY_DATA, lifeMaps: [{ ...data.lifeMaps[0], takenAt: '' }], log: { 'not-a-day': { h1: 'done' } } });
assert.equal(odd.life_maps['map-0'].taken_at, null);
assert.ok(isEmptyTables({ ...odd, life_maps: {} }));

// Two maps taken at the same moment both survive.
const twins = appDataToRows({ ...EMPTY_DATA, lifeMaps: [data.lifeMaps[0], { ...data.lifeMaps[0], focus: ['Career'] }] });
assert.equal(Object.keys(twins.life_maps).length, 2);

// Diff: nothing changed -> nothing to send.
assert.ok(isEmptyChanges(diff(rows, appDataToRows(structuredClone(data)))));

// Diff: a habit ticked, a plan item removed, the coach replied.
const next: AppData = {
  ...data,
  log: { ...data.log, '2026-12-04': { h2: 'done' } },
  plan: [],
  coachThread: [...data.coachThread, { role: 'user', content: 'Thanks' }],
};
const changes = diff(rows, appDataToRows(next));
assert.deepEqual(changes.upserts.habit_logs!.map((r) => r.key), ['2026-12-04|h2']);
assert.deepEqual(changes.upserts.messages!.map((r) => r.key), ['coach|00002']);
assert.deepEqual(changes.deletes.plan_items, ['p1']);
assert.equal(changes.upserts.habits, undefined);
// Applying the diff reaches the new state.
assert.deepEqual(rowsToAppData(apply(rows, changes)), next);

// Delete all data -> every row is deleted.
const wipe = diff(rows, appDataToRows(EMPTY_DATA));
assert.deepEqual(wipe.deletes.user_state, ['me']);
assert.equal(wipe.deletes.messages!.length, 3);

// Server rows come back with extra columns and reordered JSON keys; normalize makes them comparable.
const fromServer = structuredClone(rows) as Tables;
for (const table of Object.values(fromServer)) {
  for (const r of Object.values(table)) Object.assign(r, { user_id: 'u1', updated_at: '2026-12-05T00:00:00Z' });
}
fromServer.habit_logs['2026-12-02|h1'].day = '2026-12-02';
assert.ok(isEmptyChanges(diff(rows, normalize(fromServer))));

// Sign-in on a new device: everything from both sides is kept.
const phoneOnly = appDataToRows({ ...EMPTY_DATA, consent: data.consent, plan: [{ ...data.plan[0], id: 'p9' }] });
const merged = rowsToAppData(reconcile(rows, phoneOnly, null));
assert.deepEqual(merged.plan.map((p) => p.id), ['p1', 'p9']);
assert.equal(merged.profile, data.profile); // the account's vision survives a device that has none
// (this device's single user_state row wins, so its consent is kept)
assert.deepEqual(merged.consent, data.consent);

// Returning device: edits made offline here are applied on top of the account, keeping other devices' edits.
const synced = rows;
const cloudNow = appDataToRows({ ...data, plan: [...data.plan, { ...data.plan[0], id: 'pOther' }] });
const localNow = appDataToRows({ ...data, habits: [data.habits[0]] }); // removed h2 offline
const result = rowsToAppData(reconcile(cloudNow, localNow, synced));
assert.deepEqual(result.habits.map((h) => h.id), ['h1']);
assert.deepEqual(result.plan.map((p) => p.id), ['p1', 'pOther']);

// Returning device: another device rewrote the vision, this one re-agreed to new terms offline. Both kept.
const newConsent = { termsVersion: '2027-01-01', agreedAt: '2027-01-02T00:00:00.000Z' };
const both = rowsToAppData(
  reconcile(appDataToRows({ ...data, profile: 'New vision' }), appDataToRows({ ...data, consent: newConsent }), synced),
);
assert.equal(both.profile, 'New vision');
assert.deepEqual(both.consent, newConsent);

// A cleared device never deletes the account's data.
assert.deepEqual(rowsToAppData(reconcile(rows, emptyTables(), synced)), data);

console.log('sync tests passed');
