// Server-only: identifies an influence the user typed ("huberman" → Andrew Huberman, podcast) so the
// coach can use it. The user confirms the result in the app; nothing is stored unconfirmed.
import Anthropic from '@anthropic-ai/sdk';

import { parseCandidate, type Candidate } from '@/lib/influences';
import { provider } from '@/server/coach';
import { identifyWithGemini } from '@/server/gemini';
import { identifyWithOpenAI } from '@/server/openai';

const CLAUDE_MODEL = 'claude-haiku-5-5';
const MAX_CANDIDATES = 2;

export const IDENTIFY_PROMPT = `You help a life-coaching app understand who or what has shaped a user. The user typed the name of an influence: a person, book, podcast, course, teacher, or tradition.

Identify it. Reply with JSON only, no other text:
{"matches": [{"name": "...", "kind": "person|book|podcast|course|tradition|personal|other", "description": "...", "lens": "...", "caution": false}]}

Rules:
- "matches": the most likely identification first; a second only if the name is genuinely ambiguous (two well-known people or works). Never more than 2.
- If you don't recognise it with confidence, reply {"matches": []}. Never guess or invent a person, book or fact.
- If it is clearly someone from the user's own life (e.g. "my coach Dave", "grandma"), reply with one match of kind "personal", the name as written, and empty description and lens.
- "name": the proper, full name (e.g. "Andrew Huberman", "Atomic Habits (James Clear)").
- "description": one short factual line, under 120 characters (e.g. "Neuroscientist; host of the Huberman Lab podcast.").
- "lens": one or two sentences, in your own words, on their core ideas, written for a coach who will frame advice in these terms. No quotes from them.
- "caution": true only if they are widely known for promoting contempt for women or other groups, hate, violence, or scams. Then the lens describes what people are usually drawn to in them (e.g. discipline, strength, ambition) in healthy terms, without repeating or endorsing the harmful views.`;

/** Pull the matches out of a model reply and validate each one. */
export function parseMatches(text: string): Candidate[] {
  const json = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
  try {
    const data = JSON.parse(json) as { matches?: unknown };
    if (!Array.isArray(data.matches)) return [];
    return data.matches.flatMap((m) => parseCandidate(m) ?? []).slice(0, MAX_CANDIDATES);
  } catch {
    return [];
  }
}

let claude: Anthropic | null = null;

export async function identifyInfluence(typed: string): Promise<Candidate[]> {
  const user = `The user typed: ${JSON.stringify(typed)}`;
  if (provider() === 'openai') return parseMatches(await identifyWithOpenAI(IDENTIFY_PROMPT, user));
  if (provider() === 'gemini') return parseMatches(await identifyWithGemini(IDENTIFY_PROMPT, user));

  claude ??= new Anthropic();
  const response = await claude.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 1000,
    system: IDENTIFY_PROMPT,
    messages: [{ role: 'user', content: user }],
  });
  const text = response.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('');
  return parseMatches(text);
}
