// Run: npx tsx tests/coach-text.test.ts
// The hosted server can't read src/coach/*.md, so they're bundled via src/server/coach-text.ts.
// This fails if someone edited a .md file without rerunning: node scripts/build-coach-text.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { coachTextSource } from '../scripts/build-coach-text.mjs';

const current = fs.readFileSync('src/server/coach-text.ts', 'utf8').replace(/\r\n/g, '\n');
assert.equal(current, coachTextSource(), 'src/server/coach-text.ts is out of date: run node scripts/build-coach-text.mjs');

console.log('coach text tests passed');
