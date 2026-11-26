// Run: npx tsx tests/setup.test.ts
import assert from 'node:assert/strict';
import { isSetupComplete, nextSetupStep, setupSteps } from '../src/lib/setup';

const map = { scores: {}, focus: [], why: '', takenAt: '2026-11-26T10:00:00Z' } as never;
const influences = { ratings: {}, others: '', tone: 'balanced', takenAt: '2026-11-26T10:00:00Z' } as never;
const fresh = { lifeMaps: [], influences: null, profile: null };

// A new user has three steps, none done, and starts with the life map.
assert.deepEqual(
  setupSteps(fresh).map((s) => [s.key, s.done]),
  [
    ['lifeMap', false],
    ['influences', false],
    ['session', false],
  ],
);
assert.equal(nextSetupStep(fresh)?.key, 'lifeMap');
assert.equal(isSetupComplete(fresh), false);

// Steps tick off as they go.
assert.equal(nextSetupStep({ ...fresh, lifeMaps: [map] })?.key, 'influences');
assert.equal(nextSetupStep({ ...fresh, lifeMaps: [map], influences })?.key, 'session');
const halfway = { ...fresh, lifeMaps: [map], influences };
assert.equal(isSetupComplete(halfway), false);

// Setup is complete once the first session has produced a Vision Profile.
const done = { lifeMaps: [map], influences, profile: '# My vision' };
assert.equal(isSetupComplete(done), true);
assert.equal(nextSetupStep(done), null);
assert.ok(setupSteps(done).every((s) => s.done));

console.log('setup tests passed');
