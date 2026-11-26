// Quick replies: the coach can end a message with a "# Choices" (pick one) or "# Rank" (put in order) block.
// The app hides the block and shows the options as buttons.

export type Choices = { mode: 'pick' | 'rank'; options: string[] };

export const MAX_OPTIONS = 5;
export const MAX_OPTION = 60;

// Fenced anywhere, or (as Gemini often writes it) unfenced at the very end of the message.
const FENCED = /```[a-z]*\s*\n#\s*(Choices|Rank)\s*\n([\s\S]*?)```/i;
const TRAILING = /(?:^|\n)[ \t]*#{1,3}[ \t]*(Choices|Rank)[ \t]*:?[ \t]*\r?\n((?:[ \t]*[-*][^\n]*(?:\n|$))+)\s*$/i;
const findBlock = (text: string) => text.match(FENCED) ?? text.match(TRAILING);

/** The options in a coach reply's Choices/Rank block: 2–5 unique, short options, or null. */
export function extractChoices(text: string): Choices | null {
  const match = findBlock(text);
  if (!match) return null;
  const seen = new Set<string>();
  const options: string[] = [];
  for (const line of match[2].split('\n')) {
    const option = line.trim().replace(/^[-*]\s*/, '').trim().slice(0, MAX_OPTION);
    if (!option || seen.has(option.toLowerCase())) continue;
    seen.add(option.toLowerCase());
    options.push(option);
    if (options.length === MAX_OPTIONS) break;
  }
  if (options.length < 2) return null;
  return { mode: match[1].toLowerCase() === 'rank' ? 'rank' : 'pick', options };
}

/** The reply with any Choices/Rank block removed, for the chat view. */
export function withoutChoices(text: string): string {
  const match = findBlock(text);
  return (match ? text.replace(match[0], '') : text).trim();
}

/** What a ranking sends to the coach, e.g. "My order: 1. Time, 2. Money". */
export function rankedAnswer(order: string[]): string {
  return `My order: ${order.map((o, i) => `${i + 1}. ${o}`).join(', ')}`;
}
