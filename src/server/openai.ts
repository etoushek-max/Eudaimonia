// Server-only: talks to the OpenAI API (paid key, OPENAI_API_KEY in .env). Never import this from app screens.
import OpenAI, { toFile } from 'openai';

import { messageText } from '@/lib/profile';
import type { ChatMessage } from '@/lib/types';

// Overridable from .env / EAS env vars. gpt-5-mini was retired by OpenAI (Dec 2026); gpt-6.1-terra is its successor.
const DEEP_MODEL = process.env.OPENAI_MODEL || 'gpt-6.1-terra';
const ROUTINE_MODEL = process.env.OPENAI_CHECKIN_MODEL || DEEP_MODEL;
const TRANSCRIBE_MODEL = process.env.OPENAI_TRANSCRIBE_MODEL || 'gpt-4o-mini-transcribe';

export function hasOpenAIKey(): boolean {
  return Boolean(process.env.OPENAI_API_KEY);
}

let client: OpenAI | null = null;
function getClient(): OpenAI {
  client ??= new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return client;
}

// gpt-6.x models take 'none' (no reasoning) instead of the older 'minimal'.
type Effort = 'none' | 'low';

async function respond(opts: {
  model: string;
  system: string;
  messages: { role: 'user' | 'assistant'; content: string }[];
  effort: Effort;
  maxTokens: number;
  json?: boolean;
}) {
  const create = (effort: Effort) =>
    getClient().responses.create({
      model: opts.model,
      instructions: opts.system,
      input: opts.messages,
      max_output_tokens: opts.maxTokens,
      reasoning: { effort },
      ...(opts.json ? { text: { format: { type: 'json_object' as const } } } : {}),
      // Don't keep conversations on OpenAI's side; the app holds the history.
      store: false,
    });
  let response;
  try {
    response = await create(opts.effort);
  } catch (e) {
    // Models differ in which reasoning settings they accept: fall back to 'low' rather than fail.
    const unsupportedEffort =
      e instanceof OpenAI.BadRequestError && /reasoning/i.test(`${e.param ?? ''} ${e.message}`);
    if (!unsupportedEffort || opts.effort === 'low') throw e;
    response = await create('low');
  }
  const refused = response.output.some(
    (item) => item.type === 'message' && item.content.some((part) => part.type === 'refusal'),
  );
  const blocked = refused || response.incomplete_details?.reason === 'content_filter';
  return { text: response.output_text ?? '', blocked };
}

export async function runOpenAI(opts: {
  deep: boolean;
  system: string;
  messages: ChatMessage[];
}): Promise<{ text: string; model: string; blocked: boolean }> {
  const model = opts.deep ? DEEP_MODEL : ROUTINE_MODEL;
  const messages = opts.messages
    .map((m) => ({ role: m.role === 'assistant' ? ('assistant' as const) : ('user' as const), content: messageText(m) }))
    .filter((m) => m.content);
  // Low reasoning keeps replies quick in chat; check-ins need even less.
  const r = await respond({ model, system: opts.system, messages, effort: opts.deep ? 'low' : 'none', maxTokens: 16000 });
  return { ...r, model };
}

/** A short JSON-only answer (used to identify influences and to write reminders). */
export async function identifyWithOpenAI(system: string, user: string, maxTokens = 2000): Promise<string> {
  const r = await respond({
    model: ROUTINE_MODEL,
    system,
    // OpenAI's JSON mode requires the word "JSON" in the input itself, not only the instructions.
    messages: [{ role: 'user', content: `${user}\n\nAnswer in JSON.` }],
    effort: 'none',
    maxTokens,
    json: true,
  });
  return r.text;
}

/** File names OpenAI transcription accepts, by the audio types the app sends. Raw AAC isn't one. */
const AUDIO_FILES: Record<string, string> = {
  'audio/wav': 'voice.wav',
  'audio/mp4': 'voice.m4a',
  'audio/mpeg': 'voice.mp3',
  'audio/ogg': 'voice.ogg',
  'audio/flac': 'voice.flac',
};

export function canTranscribeWithOpenAI(mimeType: string): boolean {
  return hasOpenAIKey() && mimeType in AUDIO_FILES;
}

/** Speech to text for the in-app mic button. Returns the transcript only. */
export async function transcribeWithOpenAI(audioBase64: string, mimeType: string): Promise<string> {
  const file = await toFile(Buffer.from(audioBase64, 'base64'), AUDIO_FILES[mimeType], { type: mimeType });
  const result = await getClient().audio.transcriptions.create({ file, model: TRANSCRIBE_MODEL });
  return result.text.trim();
}

export { OpenAI };
