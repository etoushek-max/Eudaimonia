// "Zoom in": the breakdown of one life-map area into its parts (Body → sleep, eating, movement, …),
// plus parts the person adds themselves. Shared by the app and the server (validation + coach context).
import { dateKey } from './dates';
import type { LifeMap } from './life-map';

/** Suggested parts for every life-map area (their own areas use only parts they add). */
export const AREA_PARTS: Readonly<Record<string, readonly string[]>> = {
  // Weight-neutral: how the body feels and what it can do, never how it looks.
  Body: ['Sleep', 'Eating', 'Movement', 'Strength', 'Energy', 'Body image', 'Health & pain'],
  'Mental health': ['Mood', 'Stress', 'Worry', 'Self-talk', 'Asking for help'],
  Relationships: ['Partner', 'Family', 'Friends', 'Community'],
  'Time & attention': ['Screens', 'Focus', 'Work hours', 'Free time'],
  Career: ['Enjoying the work', 'Skills', 'Direction', 'Recognition', 'Work relationships'],
  Money: ['Spending', 'Saving', 'Earning', 'Debt', 'Money worry'],
  'Purpose & spirituality': ['Meaning', 'Values', 'Faith or practice', 'Reflection'],
  'Contribution & service': ['Helping people', 'Volunteering', 'Giving', 'Mentoring'],
  'Home & environment': ['Tidiness', 'Comfort', 'Nature & outdoors', 'Neighbourhood'],
  'Learning & growth': ['Reading', 'New skills', 'Curiosity', 'Courses & study'],
  'Play & rest': ['Fun', 'Hobbies', 'Rest', 'Holidays & breaks'],
};

/** One line under each part while rating, so everyone rates the same thing. */
export const PART_HINTS: Readonly<Record<string, string>> = {
  Sleep: 'How well and how long you sleep, and how rested you wake up.',
  Eating: 'How well you nourish yourself: regular meals, variety, and how you feel about food.',
  Movement: 'How much you move day to day: walking, sport, anything active.',
  Strength: 'How strong and capable your body feels: carrying, stairs, lifting.',
  Energy: 'How much energy you have through the day.',
  'Body image': 'How you feel about your body, and how kindly you treat it. Not how it should look.',
  'Health & pain': 'Aches, pain, illness, and keeping up with check-ups.',
  Partner: 'Your relationship with your partner, or with being single if that’s you.',
  Family: 'How things are with the family you grew up with and the one you have now.',
  Friends: 'Having friends you can be yourself with, and time with them.',
  Community: 'Feeling part of something: neighbours, groups, teams, faith, causes.',
  Screens: 'How you feel about the time you spend on your phone and other screens.',
  Focus: 'Being able to concentrate on what matters without getting pulled away.',
  'Work hours': 'How much of your life work takes up, and whether that feels right.',
  'Free time': 'Having time that’s truly yours, and using it in ways you enjoy.',
  Mood: 'How you feel most days, from heavy to light.',
  Stress: 'How much pressure you carry, and how well you come down from it.',
  Worry: 'How much your mind runs on what might go wrong.',
  'Self-talk': 'How you speak to yourself, especially when things go badly.',
  'Asking for help': 'How easily you reach out to people, or a professional, when you need to.',
  'Enjoying the work': 'How much of your work day you actually like doing.',
  Skills: 'How capable you feel at your work, and whether you’re getting better.',
  Direction: 'Knowing where your career is heading, and wanting to go there.',
  Recognition: 'Feeling seen and fairly rewarded for what you do.',
  'Work relationships': 'How things are with the people you work with.',
  Spending: 'Spending in line with what you value, without regret.',
  Saving: 'Putting something aside, for later and for surprises.',
  Earning: 'How you feel about what you earn and how you earn it.',
  Debt: 'How manageable any debt feels. Skip this if you have none.',
  'Money worry': 'How much money is on your mind.',
  Meaning: 'Feeling your days add up to something that matters to you.',
  Values: 'Living by what you believe in, day to day.',
  'Faith or practice': 'Your faith, spiritual practice or tradition, if you have one.',
  Reflection: 'Time to step back, think and notice how you’re living.',
  'Helping people': 'Small, everyday ways you help the people around you.',
  Volunteering: 'Giving your time to a cause or group.',
  Giving: 'Giving money or things to causes you care about.',
  Mentoring: 'Sharing what you know with someone earlier on their road.',
  Tidiness: 'How ordered your space is, as much as you want it to be.',
  Comfort: 'How good it feels to be at home.',
  'Nature & outdoors': 'Time outside, in green or open space.',
  Neighbourhood: 'How you feel about where you live and the people near you.',
  Reading: 'Reading what you want to read, as much as you’d like.',
  'New skills': 'Learning to do something new.',
  Curiosity: 'Following questions and interests just because they pull you.',
  'Courses & study': 'Formal learning: classes, courses, a qualification.',
  Fun: 'Laughing, playing and doing things just because they’re enjoyable.',
  Hobbies: 'Time for the things you love doing for their own sake.',
  Rest: 'Real rest: switching off and recovering, not just collapsing.',
  'Holidays & breaks': 'Getting proper time away.',
};

/** What 1 and 10 mean. 10 is always the good end, which needs saying for parts like Stress or Debt. */
const DEFAULT_ENDS = ['Not how I want it', 'Just how I want it'] as const;
const PART_ENDS: Readonly<Record<string, readonly [string, string]>> = {
  Mood: ['Mostly heavy', 'Mostly light'],
  Stress: ['Overwhelmed', 'Calm, in control'],
  Worry: ['Always worried', 'Rarely worried'],
  'Self-talk': ['Harsh', 'Kind'],
  'Asking for help': ['Very hard', 'Easy'],
  'Body image': ['Hard on myself', 'At peace with it'],
  'Health & pain': ['A daily struggle', 'Feeling well'],
  Screens: ['Far from right', 'Just right'],
  'Work hours': ['Far from right', 'Just right'],
  Debt: ['Weighing on me', 'Under control'],
  'Money worry': ['Always on my mind', 'Rarely on my mind'],
};
export const partEnds = (part: string): readonly [string, string] => PART_ENDS[part] ?? DEFAULT_ENDS;

/** Parts that were renamed: ratings saved under the old name carry over. */
const RENAMED: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  Body: { Food: 'Eating', Fitness: 'Movement' },
};

export const MAX_OWN_PARTS = 3;
export const MAX_PART_NAME = 40;
const MAX_WHY = 300;
/** A score this far from the previous map's re-offers the zoom-in on retake. */
const BIG_CHANGE = 2;

export interface AreaDetail {
  area: string;
  /** Part name -> satisfaction 1–10. Parts that don't apply are left out. */
  scores: Record<string, number>;
  /** Parts they added themselves (each also has a score). */
  own: string[];
  /** The part that matters most to them right now. */
  mostImportant: string | null;
  why: string;
  takenAt: string;
}

const isRating = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 10;

/** Validate a breakdown from untrusted input. Returns null if it isn't valid. */
export function parseAreaDetail(input: unknown): AreaDetail | null {
  if (typeof input !== 'object' || input === null) return null;
  const d = input as Record<string, unknown>;
  if (typeof d.area !== 'string' || !(d.area in AREA_PARTS)) return null;
  const suggested = AREA_PARTS[d.area];
  if (!Array.isArray(d.own) || d.own.length > MAX_OWN_PARTS) return null;
  const own: string[] = [];
  const taken = new Set(suggested.map((p) => p.toLowerCase()));
  for (const raw of d.own) {
    if (typeof raw !== 'string') return null;
    const name = raw.trim();
    if (!name || name.length > MAX_PART_NAME || taken.has(name.toLowerCase())) return null;
    taken.add(name.toLowerCase());
    own.push(name);
  }
  if (typeof d.scores !== 'object' || d.scores === null) return null;
  const allowed = new Set([...suggested, ...own]);
  const renamed = RENAMED[d.area] ?? {};
  const rename = (part: string) => (part in renamed && !own.includes(renamed[part]) ? renamed[part] : part);
  const scores: Record<string, number> = {};
  for (const [raw, value] of Object.entries(d.scores as Record<string, unknown>)) {
    const part = rename(raw);
    if (!allowed.has(part) || !isRating(value)) return null;
    scores[part] = value;
  }
  if (Object.keys(scores).length === 0) return null;
  if (own.some((p) => scores[p] === undefined)) return null;
  const mostImportant = typeof d.mostImportant === 'string' ? rename(d.mostImportant) : (d.mostImportant ?? null);
  if (mostImportant !== null && (typeof mostImportant !== 'string' || scores[mostImportant] === undefined)) return null;
  return {
    area: d.area,
    scores,
    own,
    mostImportant,
    why: typeof d.why === 'string' ? d.why.trim().slice(0, MAX_WHY) : '',
    takenAt: typeof d.takenAt === 'string' ? d.takenAt.slice(0, 40) : '',
  };
}

/**
 * Breakdowns sent to the server. One it can't read (say, an area added in a newer app than the server)
 * is left out, so it never stops someone from talking to their coach.
 */
export function parseAreaDetails(input: unknown, max: number): AreaDetail[] {
  return Array.isArray(input) ? input.slice(0, max).flatMap((d) => parseAreaDetail(d) ?? []) : [];
}

/** The most recent breakdown for each area. */
export function latestDetails(details: AreaDetail[]): Map<string, AreaDetail> {
  const latest = new Map<string, AreaDetail>();
  for (const d of details) {
    const current = latest.get(d.area);
    if (!current || d.takenAt > current.takenAt) latest.set(d.area, d);
  }
  return latest;
}

/** The latest and previous breakdown per area — what the coach needs, nothing older. */
export function recentDetails(details: AreaDetail[]): AreaDetail[] {
  const byArea = new Map<string, AreaDetail[]>();
  for (const d of [...details].sort((a, b) => b.takenAt.localeCompare(a.takenAt))) {
    const list = byArea.get(d.area) ?? [];
    if (list.length < 2) byArea.set(d.area, [...list, d]);
  }
  return [...byArea.values()].flat();
}

/** Plain-text breakdowns for the coach, next to each area's overall gut score. */
export function areaDetailSummary(details: AreaDetail[], map: LifeMap | null): string {
  const latest = latestDetails(details);
  if (latest.size === 0) return '';
  const lines = [...latest.values()].map((d) => {
    const previous = details
      .filter((x) => x.area === d.area && x.takenAt < d.takenAt)
      .sort((a, b) => b.takenAt.localeCompare(a.takenAt))[0];
    const overall = map?.scores[d.area];
    const parts = Object.entries(d.scores).map(([part, score]) => {
      const before = previous?.scores[part];
      const change = before === undefined || before === score ? '' : ` (was ${before})`;
      return `${part} ${score}${change}${d.own.includes(part) ? ' (their own)' : ''}`;
    });
    const most = d.mostImportant
      ? ` Matters most now: ${d.mostImportant}${d.why ? ` — "${d.why}"` : ''}.`
      : d.why
        ? ` Note: "${d.why}".`
        : '';
    const head = `${d.area} (${overall ? `overall ${overall}/10, ` : ''}broken down ${d.takenAt.slice(0, 10)})`;
    return `- ${head}: ${parts.join(', ')}.${most}`;
  });
  return ['Area breakdowns ("zoom in") — the parts behind an area score, 1–10. 10 is always the good end (a high Stress, Worry or Debt score means it is going well, not that there is a lot of it):', ...lines].join('\n');
}

/**
 * The area to offer a zoom-in for today, or null. Focus areas first, then areas whose score moved
 * by 2+ since the previous map; only areas with parts; only if not broken down since this map was
 * taken; and at most one a day.
 */
export function nextZoomIn(
  map: LifeMap | null,
  previous: LifeMap | null,
  details: AreaDetail[],
  today: string = dateKey(),
): string | null {
  if (!map) return null;
  if (details.some((d) => dateKey(new Date(d.takenAt)) === today)) return null;
  const doneSinceMap = new Set(details.filter((d) => d.takenAt >= map.takenAt).map((d) => d.area));
  const moved = Object.keys(map.scores).filter((area) => {
    const before = previous?.scores[area];
    return before !== undefined && Math.abs(map.scores[area] - before) >= BIG_CHANGE;
  });
  const candidates = [...map.focus, ...moved].filter((area) => area in AREA_PARTS && !doneSinceMap.has(area));
  return candidates[0] ?? null;
}

// ── Re-rating parts in the weekly check-in ────────────────────────────────────────────────────
// Theo asks how parts have moved with a "# Rerate" block ("- Body | Sleep" per line). The app shows a
// card of 1–10 taps, saves a new breakdown for each area, and sends the change into the chat.

export interface RerateItem {
  area: string;
  part: string;
  /** Their latest rating of this part, if any. */
  last: number | null;
}

export const MAX_RERATE = 6;
const RERATE_FENCED = /```[a-z]*\s*\n#\s*Rerate\s*\n([\s\S]*?)```/i;
const RERATE_TRAILING = /(?:^|\n)[ \t]*#{1,3}[ \t]*Rerate[ \t]*:?[ \t]*\r?\n((?:[ \t]*[-*][^\n]*(?:\n|$))+)\s*$/i;
const findRerate = (text: string) => text.match(RERATE_FENCED) ?? text.match(RERATE_TRAILING);

/** Parts the coach asked them to re-rate: only real parts of their zoomed-in areas. */
export function extractRerate(text: string, details: AreaDetail[]): RerateItem[] {
  const match = findRerate(text);
  if (!match) return [];
  const latest = latestDetails(details);
  const items: RerateItem[] = [];
  for (const line of match[1].split('\n')) {
    const [rawArea, rawPart] = line.replace(/^[\s*-]+/, '').split('|').map((x) => x?.trim() ?? '');
    if (!rawArea || !rawPart) continue;
    const area = Object.keys(AREA_PARTS).find((a) => a.toLowerCase() === rawArea.toLowerCase());
    const d = area ? latest.get(area) : undefined;
    if (!area || !d) continue;
    const part = Object.keys(d.scores).find((p) => p.toLowerCase() === rawPart.toLowerCase());
    if (!part || items.some((i) => i.area === area && i.part === part)) continue;
    items.push({ area, part, last: d.scores[part] ?? null });
    if (items.length === MAX_RERATE) break;
  }
  return items;
}

/** The reply with the Rerate block removed, for the chat view. */
export function withoutRerate(text: string): string {
  const match = findRerate(text);
  return (match ? text.replace(match[0], '') : text).trim();
}

/** New breakdowns (one per area) carrying their new ratings; other parts keep their last scores. */
export function applyRerate(details: AreaDetail[], scores: { area: string; part: string; score: number }[], now = new Date()): AreaDetail[] {
  const latest = latestDetails(details);
  const byArea = new Map<string, AreaDetail>();
  for (const s of scores) {
    const base = byArea.get(s.area) ?? latest.get(s.area);
    if (!base || !isRating(s.score)) continue;
    byArea.set(s.area, { ...base, scores: { ...base.scores, [s.part]: s.score }, takenAt: now.toISOString() });
  }
  return [...byArea.values()];
}

/** What the app sends into the chat after they re-rate. */
export function rerateAnswer(items: RerateItem[], scores: Record<string, number>): string {
  const parts = items
    .filter((i) => scores[`${i.area}|${i.part}`])
    .map((i) => {
      const now = scores[`${i.area}|${i.part}`];
      return `${i.part} (${i.area}) ${now}${i.last !== null && i.last !== now ? `, was ${i.last}` : i.last === now ? ', same' : ''}`;
    });
  return `Where my parts are now: ${parts.join('; ')}.`;
}
