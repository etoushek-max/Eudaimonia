// Server-only: the coach plans the coming week's reminders from the user's goals — the words for
// each check-in and nudge, plus a few extra touchpoints it chooses. The app's code still decides
// how many are sent and when (quiet hours, caps, back-off). Never import this from app screens.
import Anthropic from '@anthropic-ai/sdk';

import { briefText, type ReminderBrief } from '@/lib/reminder-brief';
import { MAX_LINE, MAX_NUDGES, parseReminderLines, type ReminderLines } from '@/lib/reminders';
import { provider } from '@/server/coach';
import { identifyWithGemini } from '@/server/gemini';
import { identifyWithOpenAI } from '@/server/openai';

const CLAUDE_MODEL = 'claude-haiku-5-5';

export const REMINDER_PROMPT = `You are Theo, the coach in Eudaimonia, a life-coaching app, writing your own reminders. From the user's habits, plan and goals below, write their phone notifications for the next 7 days.

Reply with JSON only, no other text:
{"checkins": ["...", ...7], "habits": {"<habit id>": ["...", "..."]}, "plan": {"<task id>": "..."}, "nudges": [{"date": "YYYY-MM-DD", "time": "HH:MM", "text": "...", "why": "..."}]}

Principles (a reminder is support when it's their own plan, nagging when it's the app's demand):
- Ask, don't command: "How did the run go?", not "Time to run!".
- Quote their own plan back in their words when you can ("After school drop-off — your 15-minute walk").
- Kind with misses: never guilt. A habit marked MISSED THE LAST TWO TIMES gets one supportive line asking what got in the way, or offering the tiny version.
- Every line carries a little encouragement, rotating: their own why, identity ("every walk is a vote for who you're becoming"), real progress from the numbers given ("3 of 4 this week"), a short line from Aristotle, Marcus Aurelius, Seneca or Epictetus (public domain, at most two in the whole week), or a small practical tip.
- Match their tone: gentle = warm and soft; balanced = friendly and clear; direct = brief and straight, still kind.
- Vary the wording; don't repeat a line.
- Each line under ${MAX_LINE} characters, plain text, at most one emoji, no hashtags.

Fields:
- "checkins": 7 evening check-in messages, one per day in order, each inviting a quick check-in on the day.
- "habits": for each habit id, 2–4 short nudge lines for just before it.
- "plan": for each task id, one line for the day it's due, tied to why it matters to their focus when you can.
- "nudges": up to ${MAX_NUDGES} extra touchpoints you think would genuinely help this week, based on their goals and how things are going — e.g. support after two misses, a heads-up before a big task, naming real progress mid-week, a nudge toward their focus area if nothing on the plan moves it. If a focus area has no habit or task working on it, use one nudge that week to simply ask how that area is going ("How's sleep been this week?"), with no pressure to set a goal. Fewer is better; [] is fine. Never in quiet hours, never at the check-in time, dates within the 7 days. "why" is one short line the user can read explaining why you chose it.

Never give medical, legal or financial advice, never diagnose, and never mention crises or self-harm in a reminder.`;

let claude: Anthropic | null = null;

async function answerJson(user: string): Promise<string> {
  if (provider() === 'openai') return identifyWithOpenAI(REMINDER_PROMPT, `${user}\n\nAnswer in JSON.`, 4000);
  if (provider() === 'gemini') return identifyWithGemini(REMINDER_PROMPT, user, 4000);
  claude ??= new Anthropic();
  const response = await claude.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 4000,
    system: REMINDER_PROMPT,
    messages: [{ role: 'user', content: user }],
  });
  return response.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('');
}

/** Pull the JSON out of a reply (models sometimes wrap it) and validate it against the brief. */
export function parseReply(text: string, brief: ReminderBrief): Omit<ReminderLines, 'writtenAt' | 'key'> {
  let data: unknown = {};
  try {
    data = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  } catch {
    // Fall through with nothing; the app uses its own wording.
  }
  return parseReminderLines(data, {
    habitIds: brief.habits.map((h) => h.id),
    planIds: brief.plan.map((p) => p.id),
    from: brief.today,
    to: brief.until,
  });
}

export async function writeReminders(brief: ReminderBrief): Promise<Omit<ReminderLines, 'writtenAt' | 'key'>> {
  return parseReply(await answerJson(briefText(brief)), brief);
}
