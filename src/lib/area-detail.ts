// "Zoom in": the breakdown of one life-map area into its parts (Body → sleep, eating, movement, …),
// plus parts the person adds themselves. Shared by the app and the server (validation + coach context).
import { dateKey } from './dates';
import type { LifeMap } from './life-map';

/** Suggested parts for each coached area. Other areas get parts when they get a playbook. */
export const AREA_PARTS: Readonly<Record<string, readonly string[]>> = {
  // Weight-neutral: how the body feels and what it can do, never how it looks.
  Body: ['Sleep', 'Eating', 'Movement', 'Strength', 'Energy', 'Body image', 'Health & pain'],
  Relationships: ['Partner', 'Family', 'Friends', 'Community'],
  'Time & attention': ['Screens', 'Focus', 'Work hours', 'Free time'],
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
};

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
  return ['Area breakdowns ("zoom in") — the parts behind an area score, 1–10:', ...lines].join('\n');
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
