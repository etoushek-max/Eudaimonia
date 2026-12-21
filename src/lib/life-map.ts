// The life map: a personal "Wheel of Life". The user picks the areas they care about (from our list,
// plus up to 3 of their own), then marks how close each one is to their potential. The gap between
// the two is their room for growth.
// Shared by the app (wheel + form) and the server (validation + coach context).

export interface LifeArea {
  name: string;
  /** Short label for the wheel. */
  short: string;
  hint: string;
  /** Playbook file in src/coach/playbooks for areas with full coaching. */
  playbook?: 'body' | 'time-attention' | 'relationships';
}

export const LIFE_AREAS: readonly LifeArea[] = [
  { name: 'Body', short: 'Body', hint: 'Sleep, eating, movement, energy, health', playbook: 'body' },
  { name: 'Mental health', short: 'Mind', hint: 'Mood, stress, calm' },
  { name: 'Relationships', short: 'People', hint: 'Partner, family, friends, community', playbook: 'relationships' },
  { name: 'Time & attention', short: 'Time', hint: 'Screens, gaming, focus, work hours', playbook: 'time-attention' },
  { name: 'Career', short: 'Career', hint: 'Work, skills, ambition' },
  { name: 'Money', short: 'Money', hint: 'Spending, saving, money stress' },
  { name: 'Purpose & spirituality', short: 'Purpose', hint: 'Meaning, values, faith' },
  { name: 'Contribution & service', short: 'Giving', hint: 'Volunteering, helping others' },
  { name: 'Home & environment', short: 'Home', hint: 'Your space, tidiness' },
  { name: 'Learning & growth', short: 'Growth', hint: 'Reading, skills, curiosity' },
  { name: 'Play & rest', short: 'Play', hint: 'Fun, hobbies, recovery' },
];

export const MAX_FOCUS = 3;
/** Focus areas picked in the life map now (older maps may have up to MAX_FOCUS, or one). */
export const FOCUS_PICK = 2;
/** Areas of their own, beyond our list. */
export const MAX_CUSTOM = 3;
export const MAX_CUSTOM_LENGTH = 30;
/** Fewest areas that make a wheel worth looking at. */
export const MIN_AREAS = 3;
const MAX_WHY = 1000;

export interface LifeMap {
  /**
   * Area name -> 1–10. For `scale: 'potential'`: where they are now, if 10 is their full potential
   * (10 − score is their room for growth). Older maps: satisfaction. Only the areas they chose.
   */
  scores: Record<string, number>;
  /** What the scores measure. Missing on maps made before 2026-12-06 (satisfaction). */
  scale?: 'potential' | 'satisfaction';
  /** Areas they added themselves (names not in LIFE_AREAS). */
  custom?: string[];
  /** Up to 3 area names where they most want to grow first. */
  focus: string[];
  /**
   * In their words. First map: "What made you download Eudaimonia today?"
   * Retakes: "What keeps you coming back to this work?"
   */
  whyNow: string;
  takenAt: string;
}

const AREA_NAMES = new Set(LIFE_AREAS.map((a) => a.name));

/**
 * Tidy a user-typed area name: no control characters or angle brackets (it is shown to the coach),
 * single spaces, capped length. Returns '' if nothing is left.
 */
export function cleanAreaName(raw: string): string {
  return raw
    .replace(/[\u0000-\u001f\u007f<>`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_CUSTOM_LENGTH)
    .trim();
}

/** Validate a life map from untrusted input. Returns null if it isn't a valid map. */
export function parseLifeMap(input: unknown): LifeMap | null {
  if (typeof input !== 'object' || input === null) return null;
  const m = input as Record<string, unknown>;
  if (typeof m.scores !== 'object' || m.scores === null || !Array.isArray(m.focus)) return null;

  let custom: string[] = [];
  if (m.custom !== undefined) {
    if (!Array.isArray(m.custom) || m.custom.length > MAX_CUSTOM) return null;
    for (const c of m.custom) {
      if (typeof c !== 'string') return null;
      const name = cleanAreaName(c);
      if (!name || name !== c || AREA_NAMES.has(name) || custom.includes(name)) return null;
      custom.push(name);
    }
  }
  const allowed = new Set([...AREA_NAMES, ...custom]);

  const scores: Record<string, number> = {};
  for (const [area, value] of Object.entries(m.scores as Record<string, unknown>)) {
    if (!allowed.has(area) || typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 10) {
      return null;
    }
    scores[area] = value;
  }
  custom = custom.filter((c) => scores[c] !== undefined);
  const focus = m.focus.filter((f): f is string => typeof f === 'string' && allowed.has(f));
  if (focus.length !== m.focus.length || focus.length > MAX_FOCUS) return null;
  const scale = m.scale === 'potential' ? 'potential' : 'satisfaction';
  return {
    scores,
    scale,
    ...(custom.length ? { custom } : {}),
    focus: [...new Set(focus)],
    whyNow: typeof m.whyNow === 'string' ? m.whyNow.slice(0, MAX_WHY) : '',
    takenAt: typeof m.takenAt === 'string' ? m.takenAt.slice(0, 40) : '',
  };
}

/** Area names in display order: ours in list order, then their own in the order they added them. */
export function orderAreas(names: Iterable<string>): string[] {
  const set = new Set(names);
  return [...LIFE_AREAS.filter((a) => set.has(a.name)).map((a) => a.name), ...[...set].filter((n) => !AREA_NAMES.has(n))];
}

/** The areas on a map, in display order. */
export function mapAreas(map: Pick<LifeMap, 'scores'>): string[] {
  return orderAreas(Object.keys(map.scores));
}

/**
 * The wheel label for an area, in full, as one or two lines ("Purpose &" / "spirituality").
 * Their own areas wrap at a space; anything past two lines is trimmed.
 */
export function wheelLabel(name: string, maxLine = 14): string[] {
  if (name.length <= maxLine) return [name];
  const amp = name.indexOf(' & ');
  if (amp > 0) return [name.slice(0, amp + 2), name.slice(amp + 3)].map((l) => clipLine(l, maxLine));
  const words = name.split(' ');
  let first = '';
  while (words.length && `${first} ${words[0]}`.trim().length <= maxLine) first = `${first} ${words.shift()}`.trim();
  if (!first) first = words.shift() ?? '';
  const rest = words.join(' ');
  return rest ? [clipLine(first, maxLine), clipLine(rest, maxLine)] : [clipLine(first, maxLine)];
}

const clipLine = (line: string, max: number) => (line.length <= max ? line : `${line.slice(0, max - 1)}…`);

/** Short wheel label for an area (their own areas: first word, trimmed). */
export function areaShort(name: string): string {
  const ours = LIFE_AREAS.find((a) => a.name === name);
  if (ours) return ours.short;
  const first = name.split(' ')[0];
  return first.length > 9 ? `${first.slice(0, 8)}…` : first;
}

export function isComplete(areas: string[], scores: Record<string, number | undefined>): boolean {
  return areas.length >= MIN_AREAS && areas.every((a) => typeof scores[a] === 'number');
}

/** Plain-text summary for the coach, including change since the previous map. */
export function lifeMapSummary(map: LifeMap, previous?: LifeMap | null): string {
  const potential = map.scale === 'potential';
  const custom = new Set(map.custom ?? []);
  const lines = mapAreas(map).map((name) => {
    const now = map.scores[name];
    const before = previous?.scores[name];
    const change = before === undefined || before === now ? '' : ` (was ${before})`;
    const room = potential ? ` — room to grow: ${10 - now}` : '';
    const focus = map.focus.includes(name) ? ' ← wants to grow here first' : '';
    const ours = LIFE_AREAS.find((a) => a.name === name);
    const tag = custom.has(name) ? ' [their own area]' : ours?.playbook ? '' : ' [no full coaching yet]';
    return `- ${name}: ${now}/10${change}${room}${focus}${tag}`;
  });
  const notChosen = potential ? LIFE_AREAS.filter((a) => map.scores[a.name] === undefined).map((a) => a.name) : [];
  const when = map.takenAt ? ` (taken ${map.takenAt.slice(0, 10)})` : '';
  const prev = previous?.takenAt ? `\nPrevious map taken ${previous.takenAt.slice(0, 10)}.` : '';
  const heading = potential
    ? `Life map — the areas they care about, and where they feel they are now if 10 is their full potential${when}:`
    : `Life map — satisfaction 1–10${when}:`;
  return [
    heading,
    ...lines,
    ...(notChosen.length ? [`Areas they didn't pick as mattering to them right now: ${notChosen.join(', ')}`] : []),
    `Focus areas: ${map.focus.join(', ') || '(none chosen)'}`,
    ...(previous
      ? [
          `What keeps them coming back to this work: ${map.whyNow.trim() || '(not given)'}`,
          `Their answer last time: ${previous.whyNow.trim() || '(not given)'}`,
        ]
      : [`Why they downloaded the app: ${map.whyNow.trim() || '(not given)'}`]),
  ].join('\n') + prev;
}

/** Playbooks to load: the focus areas that have one, or all launch playbooks if none chosen. */
export function playbooksFor(map: LifeMap | null): NonNullable<LifeArea['playbook']>[] {
  const all = LIFE_AREAS.flatMap((a) => (a.playbook ? [a.playbook] : []));
  if (!map) return all;
  const chosen = LIFE_AREAS.filter((a) => a.playbook && map.focus.includes(a.name)).map((a) => a.playbook!);
  return chosen.length ? chosen : all;
}
