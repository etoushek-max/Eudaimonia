import Anthropic from '@anthropic-ai/sdk';
import { ApiError as GeminiError } from '@google/genai';

import { parseBrief } from '@/lib/reminder-brief';
import { requireUser } from '@/server/auth';
import { hasCredentials } from '@/server/coach';
import { OpenAI } from '@/server/openai';
import { writeReminders } from '@/server/reminders';

function bad(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

/** POST { brief } → { checkins, habits, plan, nudges } — the coach writes the coming week's reminders. */
export async function POST(request: Request) {
  const caller = await requireUser(request);
  if (caller instanceof Response) return caller;
  let body: { brief?: unknown };
  try {
    body = await request.json();
  } catch {
    return bad('Invalid JSON.');
  }
  const brief = parseBrief(body.brief);
  if (!brief) return bad('Invalid reminder brief.');
  if (!hasCredentials()) return bad('No AI key is set on the server.', 503);

  try {
    return Response.json(await writeReminders(brief));
  } catch (error) {
    const status =
      error instanceof GeminiError || error instanceof OpenAI.APIError || error instanceof Anthropic.APIError
        ? error.status
        : undefined;
    console.error('Reminders error', status, error instanceof Error ? error.message : error);
    if (status === 429) return bad('The AI is busy or out of quota right now.', 429);
    return bad('Could not write reminders right now.', 502);
  }
}
