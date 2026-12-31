// Run: npx tsx tests/onboarding-draft.test.ts
import assert from 'node:assert/strict';
import { parseOnboardingDraft } from '../src/lib/onboarding-draft';

const form = {
  step: 'why', areas: ['Body', 'Money', 'Chess'], custom: ['Chess'],
  scores: { Body: 3, Money: 5, Chess: 8 }, index: 2, focus: ['Body', 'Money'], whyNow: 'I want',
};
const map = { scores: { Body: 3, 'Mental health': 5, Money: 8 }, scale: 'potential', focus: ['Body', 'Mental health'], whyNow: '', takenAt: '2026-12-30T00:00:00.000Z' };

// Part-way through the form: comes back exactly.
const back = parseOnboardingDraft(JSON.parse(JSON.stringify({ form, map: null, zoomQueue: [], stage: 'form' })));
assert.deepEqual(back, { form, map: null, zoomQueue: [], stage: 'form' });
// Zooming in: only the areas left.
assert.deepEqual(parseOnboardingDraft({ form, map, zoomQueue: ['Mental health'], stage: 'zoom' })?.zoomQueue, ['Mental health']);
assert.equal(parseOnboardingDraft({ form, map, zoomQueue: [], stage: 'zoom' })?.stage, 'start');
// Never resumes past what's filled in, or with junk.
assert.equal(parseOnboardingDraft({ form: { ...form, scores: { Body: 3 } } })?.form?.step, 'rate');
assert.equal(parseOnboardingDraft({ form: { ...form, areas: [] } })?.form?.step, 'choose');
assert.equal(parseOnboardingDraft({ form: { ...form, index: 99 } })?.form?.index, 2);
assert.equal(parseOnboardingDraft({ form: { step: 'nope' } }), null);
assert.equal(parseOnboardingDraft('x'), null);
assert.equal(parseOnboardingDraft({ form, map: { bad: true }, stage: 'zoom', zoomQueue: ['Body'] })?.stage, 'form');

console.log('onboarding draft tests passed');
