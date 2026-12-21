// Run: npx tsx tests/pulse.test.ts
import assert from 'node:assert/strict';

import {
  hasPulseRequest,
  parsePulse,
  PULSE_QUESTIONS,
  pulseAnswer,
  pulseSummary,
  recentPulses,
  withoutPulseRequest,
  type Pulse,
} from '../src/lib/pulse';

// Six original questions, one per Ryff dimension.
assert.equal(PULSE_QUESTIONS.length, 6);
assert.deepEqual(
  PULSE_QUESTIONS.map((q) => q.key),
  ['purpose', 'growth', 'relationships', 'selfAcceptance', 'autonomy', 'dailyLife'],
);

const scores = { purpose: 4, growth: 5, relationships: 7, selfAcceptance: 3, autonomy: 6, dailyLife: 5 };
const first: Pulse = { scores, comment: 'Tired lately', takenAt: '2026-11-12T09:00:00.000Z' };
const second: Pulse = { scores: { ...scores, purpose: 6, selfAcceptance: 3, dailyLife: 4 }, comment: '', takenAt: '2026-11-26T09:00:00.000Z' };

// Validation at the boundary: all six, whole numbers 1–10; comment trimmed and capped.
assert.deepEqual(parsePulse(first), first);
assert.equal(parsePulse(null), null);
assert.equal(parsePulse({ ...first, scores: { ...scores, purpose: 11 } }), null);
assert.equal(parsePulse({ ...first, scores: { ...scores, purpose: 2.5 } }), null);
const { growth: _g, ...missing } = scores;
assert.equal(parsePulse({ ...first, scores: missing }), null);
assert.equal(parsePulse({ ...first, scores: { ...scores, extra: 5 } }), null);
assert.equal(parsePulse({ ...first, comment: 'x'.repeat(1000) })!.comment.length, 200);

// The coach asks for the card with a "# Pulse" block, fenced or bare at the end.
assert.ok(hasPulseRequest('Quick check first.\n\n```\n# Pulse\n```'));
assert.ok(hasPulseRequest('Quick check first.\n\n# Pulse\n'));
assert.equal(hasPulseRequest('# Pulse\nand then more text'), false);
assert.equal(hasPulseRequest('No pulse here.'), false);
assert.equal(withoutPulseRequest('Quick check first.\n\n```\n# Pulse\n```'), 'Quick check first.');
assert.equal(withoutPulseRequest('Quick check first.\n\n# Pulse'), 'Quick check first.');

// What goes into the chat when they send it.
assert.equal(
  pulseAnswer(first),
  'My flourishing pulse: Purpose 4, Growth 5, Relationships 7, Self-acceptance 3, Autonomy 6, Daily life 5. Comment: Tired lately',
);

// Latest two only, newest first.
const third: Pulse = { ...first, takenAt: '2026-10-01T09:00:00.000Z' };
assert.deepEqual(recentPulses([third, first, second]), [second, first]);

// Summary for the coach: latest, change since the previous one, and when the next is due.
const summary = pulseSummary([first, second], new Date('2026-11-27T09:00:00.000Z'));
assert.match(summary, /Latest \(2026-11-26\): Purpose 6 \(\+2\), Growth 5, Relationships 7, Self-acceptance 3, Autonomy 6, Daily life 4 \(-1\)/);
assert.match(summary, /Next pulse due in 6 days/); // weekly
assert.match(pulseSummary([first], new Date('2026-11-27T09:00:00.000Z')), /due now/);
assert.match(pulseSummary([], new Date()), /none yet/);

console.log('pulse tests passed');
