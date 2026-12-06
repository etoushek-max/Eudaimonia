import Anthropic from '@anthropic-ai/sdk';
import { ApiError as GeminiError } from '@google/genai';

import { isPersonal, MAX_OWN_NAME } from '@/lib/influences';
import { hasCredentials } from '@/server/coach';
import { identifyInfluence } from '@/server/identify';
import { requireUser } from '@/server/auth';
import { OpenAI } from '@/server/openai';

function bad(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

/** POST { text } → { matches: Candidate[] } — identify an influence the user typed. */
export async function POST(request: Request) {
  const caller = await requireUser(request);
  if (caller instanceof Response) return caller;
  let body: { text?: unknown };
  try {
    body = await request.json();
  } catch {
    return bad('Invalid JSON.');
  }
  // Validate at the boundary: a short, non-empty name.
  if (typeof body.text !== 'string') return bad('text is required.');
  const text = body.text.trim();
  if (!text || text.length > MAX_OWN_NAME) return bad(`Use 1–${MAX_OWN_NAME} characters.`);
  // People from their own life are never sent to the AI.
  if (isPersonal(text)) return Response.json({ matches: [] });
  if (!hasCredentials()) return bad('No AI key is set on the server.', 503);

  try {
    return Response.json({ matches: await identifyInfluence(text) });
  } catch (error) {
    const status =
      error instanceof GeminiError || error instanceof OpenAI.APIError || error instanceof Anthropic.APIError
        ? error.status
        : undefined;
    console.error('Identify error', status, error instanceof Error ? error.message : error);
    if (status === 429) return bad('The AI is busy or out of quota right now.', 429);
    return bad('Could not look that up right now.', 502);
  }
}
