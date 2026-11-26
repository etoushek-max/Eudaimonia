// Run: npx tsx tests/consent.test.ts
import assert from 'node:assert/strict';
import { hasAgreed, parseConsent, TERMS_VERSION } from '../src/lib/consent';

const agreed = { termsVersion: TERMS_VERSION, agreedAt: '2026-11-26T10:00:00.000Z' };

// A new user (no consent saved) sees the welcome.
assert.equal(hasAgreed(null), false);

// Agreeing to the current terms lets them in.
assert.equal(hasAgreed(agreed), true);

// Agreement to an older version of the terms asks again.
assert.equal(hasAgreed({ ...agreed, termsVersion: '1999-01-01' }), false);

// Saved data is validated at the boundary.
assert.deepEqual(parseConsent(agreed), agreed);
assert.equal(parseConsent(undefined), null);
assert.equal(parseConsent('yes'), null);
assert.equal(parseConsent({ termsVersion: TERMS_VERSION }), null);
assert.equal(parseConsent({ termsVersion: 7, agreedAt: agreed.agreedAt }), null);
assert.equal(parseConsent({ termsVersion: TERMS_VERSION, agreedAt: 'not a date' }), null);

console.log('consent tests passed');
