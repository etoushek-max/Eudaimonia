// Flourishing pulse: six 1–10 questions, one per dimension of Carol Ryff's model of psychological
// well-being. Original wording (not items from Ryff's published scale). Taken at the end of the first
// session and every two weeks after, so change over the two-week test is visible.
// Shared by the app and the server (validation + coach context).

export type PulseKey = 'purpose' | 'growth' | 'relationships' | 'selfAcceptance' | 'autonomy' | 'dailyLife';

export const PULSE_QUESTIONS: readonly { key: PulseKey; label: string; question: string }[] = [
  { key: 'purpose', label: 'Purpose', question: 'How much do you feel your days are pointed at something that matters to you?' },
  { key: 'growth', label: 'Growth', question: 'How much do you feel you’re growing into more of who you want to be?' },
  { key: 'relationships', label: 'Relationships', question: 'How much do you have people you trust and feel close to?' },
  { key: 'selfAcceptance', label: 'Self-acceptance', question: 'How much do you accept yourself as you are, flaws included?' },
  { key: 'autonomy', label: 'Autonomy', question: 'How much are you living by your own values, not others’ expectations?' },
  { key: 'dailyLife', label: 'Daily life', question: 'How well are you keeping on top of the demands of everyday life?' },
];

export const PULSE_INTERVAL_DAYS = 14;
const MAX_COMMENT = 200;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface Pulse {
  scores: Record<PulseKey, number>;
  comment: string;
  takenAt: string;
}

const isRating = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 10;

/** Validate a pulse from untrusted input: all six scores, nothing else. Null if invalid. */
export function parsePulse(input: unknown): Pulse | null {
  if (typeof input !== 'object' || input === null) return null;
  const p = input as Record<string, unknown>;
  if (typeof p.scores !== 'object' || p.scores === null) return null;
  const raw = p.scores as Record<string, unknown>;
  if (Object.keys(raw).length !== PULSE_QUESTIONS.length) return null;
  const scores = {} as Record<PulseKey, number>;
  for (const { key } of PULSE_QUESTIONS) {
    if (!isRating(raw[key])) return null;
    scores[key] = raw[key];
  }
  return {
    scores,
    comment: typeof p.comment === 'string' ? p.comment.trim().slice(0, MAX_COMMENT) : '',
    takenAt: typeof p.takenAt === 'string' ? p.takenAt.slice(0, 40) : '',
  };
}

// The coach asks for the pulse card with a "# Pulse" block: fenced anywhere, or bare at the very end.
const FENCED = /```[a-z]*\s*\n#\s*Pulse\s*\n?```/i;
const TRAILING = /(?:^|\n)[ \t]*#{1,3}[ \t]*Pulse[ \t]*\s*$/i;
const findRequest = (text: string) => text.match(FENCED) ?? text.match(TRAILING);

export function hasPulseRequest(text: string): boolean {
  return findRequest(text) !== null;
}

/** The reply with the pulse request removed, for the chat view. */
export function withoutPulseRequest(text: string): string {
  const match = findRequest(text);
  return (match ? text.replace(match[0], '') : text).trim();
}

const scoreLine = (p: Pulse, before?: Pulse) =>
  PULSE_QUESTIONS.map(({ key, label }) => {
    const diff = before ? p.scores[key] - before.scores[key] : 0;
    return `${label} ${p.scores[key]}${diff ? ` (${diff > 0 ? '+' : ''}${diff})` : ''}`;
  }).join(', ');

/** What the app sends into the chat when they submit the card. */
export function pulseAnswer(p: Pulse): string {
  return `My flourishing pulse: ${scoreLine(p)}.${p.comment ? ` Comment: ${p.comment}` : ''}`;
}

const newestFirst = (pulses: Pulse[]) => [...pulses].sort((a, b) => b.takenAt.localeCompare(a.takenAt));

/** The latest and previous pulse — all the coach needs. */
export function recentPulses(pulses: Pulse[]): Pulse[] {
  return newestFirst(pulses).slice(0, 2);
}

/** Plain-text pulse for the coach: latest scores, change since the previous one, and when the next is due. */
export function pulseSummary(pulses: Pulse[], now: Date = new Date()): string {
  const [latest, previous] = newestFirst(pulses);
  if (!latest) return 'Flourishing pulse: none yet.';
  const daysSince = Math.floor((now.getTime() - new Date(latest.takenAt).getTime()) / DAY_MS);
  const dueIn = PULSE_INTERVAL_DAYS - daysSince;
  const lines = [
    'Flourishing pulse (1–10, one per Ryff dimension):',
    `- Latest (${latest.takenAt.slice(0, 10)}): ${scoreLine(latest, previous)}.${latest.comment ? ` Comment: "${latest.comment}"` : ''}`,
  ];
  if (previous) lines.push(`- Changes in brackets are since ${previous.takenAt.slice(0, 10)}.`);
  lines.push(dueIn > 0 ? `- Next pulse due in ${dueIn} days.` : '- Next pulse: due now (offer it at the weekly review).');
  return lines.join('\n');
}
