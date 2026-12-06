// Run: npx tsx tests/auth-url.test.ts
import assert from 'node:assert/strict';

import { tokensFromUrl } from '../src/lib/auth-url';

// Supabase returns tokens after the # (implicit flow).
assert.deepEqual(tokensFromUrl('exp://192.168.1.5:8081/--/auth-callback#access_token=a1&refresh_token=r1&type=bearer'), {
  access_token: 'a1',
  refresh_token: 'r1',
});
// …or in the query.
assert.deepEqual(tokensFromUrl('eudaimonia://auth-callback?access_token=a2&refresh_token=r2'), {
  access_token: 'a2',
  refresh_token: 'r2',
});
// Errors come back readable.
assert.deepEqual(tokensFromUrl('eudaimonia://auth-callback?error=access_denied&error_description=User+cancelled'), {
  error: 'User cancelled',
});
// Nothing useful -> null.
assert.equal(tokensFromUrl('eudaimonia://auth-callback'), null);
assert.equal(tokensFromUrl('eudaimonia://auth-callback#access_token=only'), null);

console.log('auth url tests passed');
