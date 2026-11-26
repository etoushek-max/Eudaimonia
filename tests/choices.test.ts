import assert from 'node:assert/strict';

import { extractChoices, MAX_OPTION, rankedAnswer, withoutChoices } from '../src/lib/choices';

const pick = 'Which first?\n\n```\n# Choices\n- Learning\n- Money\n- Time\n```';
assert.deepEqual(extractChoices(pick), { mode: 'pick', options: ['Learning', 'Money', 'Time'] });
assert.equal(withoutChoices(pick), 'Which first?');

const rank = 'Put these in order.\n```text\n# Rank\n* Sleep\n* Food\n```\n';
assert.deepEqual(extractChoices(rank), { mode: 'rank', options: ['Sleep', 'Food'] });

// Gemini often leaves out the fence: accepted, but only at the end of the message.
const bare = 'Which one?\n\n# Choices\n- Time & attention\n- Money\n- Learning & growth\n';
assert.deepEqual(extractChoices(bare)?.options, ['Time & attention', 'Money', 'Learning & growth']);
assert.equal(withoutChoices(bare), 'Which one?');
assert.equal(extractChoices('# Choices\n- A\n- B\n\nMore text after.'), null);

// Needs 2 to 5 options; duplicates and blanks are dropped; long ones are cut.
assert.equal(extractChoices('```\n# Choices\n- Only one\n```'), null);
assert.equal(extractChoices('```\n# Choices\n- A\n- a\n-   \n```'), null);
const many = extractChoices('```\n# Choices\n' + ['A', 'B', 'C', 'D', 'E', 'F'].map((o) => `- ${o}`).join('\n') + '\n```');
assert.equal(many?.options.length, 5);
const long = extractChoices('```\n# Choices\n- ' + 'x'.repeat(100) + '\n- Short\n```');
assert.equal(long?.options[0].length, MAX_OPTION);

// No block, or another block type: nothing.
assert.equal(extractChoices('Just a question?'), null);
assert.equal(extractChoices('```\n# Week plan\n- Mon | Body | Walk\n```'), null);
assert.equal(withoutChoices('Plain text'), 'Plain text');

assert.equal(rankedAnswer(['Time', 'Money', 'Learning']), 'My order: 1. Time, 2. Money, 3. Learning');

console.log('choices tests passed');
