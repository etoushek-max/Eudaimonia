// Run: npx tsx tests/area-detail.test.ts
import assert from 'node:assert/strict';
import {
  AREA_PARTS,
  areaDetailSummary,
  latestDetails,
  nextZoomIn,
  parseAreaDetail,
  parseAreaDetails,
  partEnds,
  PART_HINTS,
  type AreaDetail,
} from '../src/lib/area-detail';
import { LIFE_AREAS, type LifeMap } from '../src/lib/life-map';

const body: AreaDetail = {
  area: 'Body',
  scores: { Sleep: 1, Eating: 10, Movement: 4, Energy: 1, 'Back pain': 3 },
  own: ['Back pain'],
  mostImportant: 'Sleep',
  why: 'I wake up at 3am most nights',
  takenAt: '2026-11-27T09:00:00.000Z',
};

// Every life-map area has suggested parts, and no part name is used twice.
assert.deepEqual(Object.keys(AREA_PARTS).sort(), LIFE_AREAS.map((a) => a.name).sort());
const allParts = Object.values(AREA_PARTS).flat();
assert.equal(new Set(allParts).size, allParts.length);

// Body: weight-neutral parts, about how the body feels and what it can do. Every suggested part has a hint.
assert.deepEqual(AREA_PARTS.Body, ['Sleep', 'Eating', 'Movement', 'Strength', 'Energy', 'Body image', 'Health & pain']);
for (const parts of Object.values(AREA_PARTS)) for (const p of parts) assert.ok(PART_HINTS[p]?.length > 10, `hint for ${p}`);

// Ratings saved under the old names carry over: Food → Eating, Fitness → Movement.
const old = parseAreaDetail({ ...body, scores: { Food: 3, Fitness: 5 }, own: [], mostImportant: 'Food' });
assert.deepEqual(old?.scores, { Eating: 3, Movement: 5 });
assert.equal(old?.mostImportant, 'Eating');

// Valid input passes through, including their own parts.
assert.deepEqual(parseAreaDetail(body), body);

// Parts can be skipped (e.g. "Partner" when single), but at least one must be rated.
assert.ok(parseAreaDetail({ ...body, scores: { Sleep: 2 }, own: [], mostImportant: null }));
assert.equal(parseAreaDetail({ ...body, scores: {}, own: [], mostImportant: null }), null);

// Invalid input is rejected at the boundary.
assert.equal(parseAreaDetail(null), null);
assert.equal(parseAreaDetail({ ...body, area: 'Money' }), null); // no parts defined
assert.equal(parseAreaDetail({ ...body, scores: { ...body.scores, Sleep: 11 } }), null);
assert.equal(parseAreaDetail({ ...body, scores: { ...body.scores, Sleep: 2.5 } }), null);
assert.equal(parseAreaDetail({ ...body, scores: { Hacking: 5 } }), null); // not a part, not their own
assert.equal(parseAreaDetail({ ...body, mostImportant: 'Food & stuff' }), null);
assert.equal(parseAreaDetail({ ...body, own: ['A', 'B', 'C', 'D'] }), null); // max 3 own parts
assert.equal(parseAreaDetail({ ...body, own: ['sleep'] }), null); // duplicates a suggested part
assert.equal(parseAreaDetail({ ...body, own: ['x'.repeat(41)] }), null);
assert.equal(parseAreaDetail({ ...body, why: 'x'.repeat(5000) })!.why.length, 300);

// Latest breakdown per area wins.
const older = { ...body, scores: { Sleep: 1 }, own: [], takenAt: '2026-11-20T09:00:00.000Z' };
assert.equal(latestDetails([body, older]).get('Body'), body);

// Summary for the coach: overall gut score next to the parts, change since last time, own parts, priority.
const map: LifeMap = {
  scores: { Body: 6, 'Time & attention': 4, Relationships: 7 },
  focus: ['Body', 'Relationships'],
  whyNow: '',
  takenAt: '2026-11-26T09:00:00.000Z',
};
const summary = areaDetailSummary([older, body], map);
assert.match(summary, /Body \(overall 6\/10/);
assert.match(summary, /Sleep 1/);
assert.match(summary, /Energy 1/);
assert.match(summary, /Back pain 3 \(their own\)/);
assert.match(summary, /Matters most now: Sleep — "I wake up at 3am most nights"/);
assert.equal(areaDetailSummary([], map), '');

// Zoom-in prompts: focus areas with parts, one per day, not again until the next life map.
assert.equal(nextZoomIn(map, null, [], '2026-11-27'), 'Body');
assert.equal(nextZoomIn(map, null, [body], '2026-11-27'), null); // already zoomed in today
assert.equal(nextZoomIn(map, null, [body], '2026-11-28'), 'Relationships');
const both = [body, { ...body, area: 'Relationships', scores: { Friends: 3 }, own: [], mostImportant: null, takenAt: '2026-11-28T09:00:00.000Z' }];
assert.equal(nextZoomIn(map, null, both, '2026-11-29'), null);
// A retake asks again for focus areas, and for areas that moved by 2 or more.
const retake: LifeMap = { ...map, scores: { ...map.scores, 'Time & attention': 7 }, takenAt: '2026-12-26T09:00:00.000Z' };
assert.equal(nextZoomIn(retake, map, both, '2026-12-26'), 'Body');
const retakeNoFocus: LifeMap = { ...retake, focus: [] };
assert.equal(nextZoomIn(retakeNoFocus, map, both, '2026-12-26'), 'Time & attention');
assert.equal(nextZoomIn(null, null, [], '2026-11-27'), null);

// The server skips a breakdown it can't read instead of refusing the whole message.
const mind = { ...body, area: 'Mental health', scores: { Stress: 4 }, own: [], mostImportant: 'Stress' };
assert.deepEqual(parseAreaDetails([body, { ...body, area: 'Not an area yet' }, mind], 24).map((d) => d.area), ['Body', 'Mental health']);
assert.deepEqual(parseAreaDetails(undefined, 24), []);
assert.equal(parseAreaDetails([body, mind], 1).length, 1);

// 10 is always the good end, and the coach is told so.
assert.deepEqual(partEnds('Stress'), ['Overwhelmed', 'Calm, in control']);
assert.equal(partEnds('Back pain')[1], 'Just how I want it');
assert.match(summary, /10 is always the good end/);

console.log('area detail tests passed');
