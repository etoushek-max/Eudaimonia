// Run: npx tsx tests/influences.test.ts
import assert from 'node:assert/strict';
import { INFLUENCES, influencesSummary, isPersonal, parseCandidate, parseInfluences, searchCards, styleSummary, suggestTone } from '../src/lib/influences';
import type { OwnInfluence } from '../src/lib/influences';

const inf = {
  ratings: { 'mel-robbins': 'love', 'dr-phil': 'love', 'david-goggins': 'love', 'brene-brown': 'no' },
  others: 'My grandad, and the Huberman podcast',
  tone: 'direct',
  takenAt: '2026-11-25T10:00:00Z',
};

// Every card has a unique id and a lens for the coach.
assert.equal(new Set(INFLUENCES.map((i) => i.id)).size, INFLUENCES.length);
assert.ok(INFLUENCES.every((i) => i.lens.length > 10 && i.name && i.symbol));

// Valid input passes through.
const parsed = parseInfluences(inf);
assert.ok(parsed);
assert.equal(parsed.tone, 'direct');
assert.equal(parsed.ratings['mel-robbins'], 'love');

// Invalid input is rejected at the boundary.
assert.equal(parseInfluences(null), null);
assert.equal(parseInfluences('love everyone'), null);
assert.equal(parseInfluences({ ...inf, tone: 'brutal' }), null);
assert.equal(parseInfluences({ ...inf, ratings: { 'andrew-tate': 'love' } }), null);
assert.equal(parseInfluences({ ...inf, ratings: { stoics: 'maybe' } }), null);
assert.equal(parseInfluences({ ...inf, ratings: null }), null);
assert.equal(parseInfluences({ ...inf, others: 'x'.repeat(5000) })!.others.length, 500);
assert.equal(parseInfluences({ ...inf, others: 42 })!.others, '');

// Tone follows the swipes.
assert.equal(suggestTone(parsed.ratings), 'direct');
assert.equal(suggestTone({ 'mel-robbins': 'no', 'dr-phil': 'no', 'david-goggins': 'no' }), 'gentle');
assert.equal(suggestTone({}), 'balanced');

// Summaries.
assert.match(styleSummary(parsed.ratings), /^You lean towards /);
assert.match(styleSummary({}), /No favourites yet/);
const summary = influencesSummary(parsed);
assert.match(summary, /Loves: .*Mel Robbins/);
assert.match(summary, /Not for them: .*Bren/);
assert.match(summary, /My grandad/);
assert.match(summary, /Preferred coaching tone: direct/);
assert.match(summary, /Lenses for their favourites/);

// --- Their own influences: added, identified by the AI, confirmed by them ---
const huberman: OwnInfluence = {
  id: 'own-1',
  name: 'Andrew Huberman',
  typed: 'huberman',
  kind: 'podcast',
  description: 'Neuroscientist; host of the Huberman Lab podcast.',
  lens: 'Science-based protocols: morning light, sleep timing, deliberate cold.',
  caution: false,
  verified: true,
};
const grandad: OwnInfluence = {
  id: 'own-2',
  name: 'My grandad',
  typed: 'My grandad',
  kind: 'personal',
  description: '',
  lens: '',
  caution: false,
  verified: true,
};
const withOwn = parseInfluences({ ...inf, own: [huberman, grandad] });
assert.ok(withOwn);
assert.equal(withOwn.own.length, 2);
assert.deepEqual(withOwn.own[0], huberman);

// Saved data from before "own" existed still loads.
assert.deepEqual(parseInfluences(inf)!.own, []);

// Own entries are validated and bounded.
assert.equal(parseInfluences({ ...inf, own: [{ ...huberman, kind: 'cult' }] }), null);
assert.equal(parseInfluences({ ...inf, own: [{ ...huberman, name: '' }] }), null);
assert.equal(parseInfluences({ ...inf, own: [{ ...huberman, name: 'x'.repeat(81) }] }), null);
assert.equal(parseInfluences({ ...inf, own: 'Huberman' }), null);
assert.equal(parseInfluences({ ...inf, own: Array.from({ length: 11 }, (_, i) => ({ ...huberman, id: `own-${i}` })) }), null);
assert.equal(parseInfluences({ ...inf, own: [{ ...huberman, lens: 'x'.repeat(2000) }] })!.own[0].lens.length, 400);

// The coach sees their own entries: identified ones with a lens, personal ones as people from their life.
const ownSummary = influencesSummary(withOwn);
assert.match(ownSummary, /Andrew Huberman \(Neuroscientist; host of the Huberman Lab podcast\.\)/);
assert.match(ownSummary, /Andrew Huberman: Science-based protocols/);
assert.match(ownSummary, /My grandad \(someone from their own life/);
const unverified: OwnInfluence = { ...huberman, id: 'own-3', name: 'Coach Dave', typed: 'Coach Dave', kind: 'other', description: '', lens: '', verified: false };
assert.match(influencesSummary({ ...withOwn, own: [unverified] }), /Coach Dave \(their words; not identified/);
const flagged: OwnInfluence = { ...huberman, id: 'own-4', name: 'Some Influencer', caution: true };
assert.match(influencesSummary({ ...withOwn, own: [flagged] }), /Some Influencer.*\[caution:/);

// AI candidates are validated before they're shown or stored.
const candidate = { name: 'Andrew Huberman', kind: 'podcast', description: 'Neuroscientist.', lens: 'Protocols.', caution: false };
assert.deepEqual(parseCandidate(candidate), candidate);
assert.equal(parseCandidate({ ...candidate, kind: 'spaceship' }), null);
assert.equal(parseCandidate({ ...candidate, name: '' }), null);
assert.equal(parseCandidate('Andrew Huberman'), null);
assert.equal(parseCandidate({ ...candidate, caution: 'yes' }), null);

// People from their own life are never sent for identification.
assert.equal(isPersonal('my grandad'), true);
assert.equal(isPersonal('My mum and dad'), true);
assert.equal(isPersonal('Myers-Briggs'), false);
assert.equal(isPersonal('Brené Brown'), false);

// Typeahead over our own cards.
assert.equal(searchCards('atomic')[0].id, 'atomic-habits');
assert.equal(searchCards('ROBBINS').length > 0, true);
assert.deepEqual(searchCards('a'), []); // too short

console.log('influences tests passed');
