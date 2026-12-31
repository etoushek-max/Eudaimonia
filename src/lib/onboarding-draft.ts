// Where someone is in first-time onboarding before their life map is saved for good, so leaving the
// app (or the phone closing it) brings them back to the same place. Pure: storage is in src/state.
import { AREA_PARTS } from './area-detail';
import { cleanAreaName, LIFE_AREAS, MAX_CUSTOM, orderAreas, parseLifeMap, type LifeMap } from './life-map';

export const FORM_STEPS = ['choose', 'rate', 'focus', 'why'] as const;
export type FormStep = (typeof FORM_STEPS)[number];

/** The life map form, part-way through. */
export interface FormDraft {
  step: FormStep;
  areas: string[];
  custom: string[];
  scores: Record<string, number>;
  index: number;
  focus: string[];
  whyNow: string;
}

export interface OnboardingDraft {
  form: FormDraft | null;
  /** The finished map, while they zoom in and make it theirs. */
  map: LifeMap | null;
  /** Areas still to zoom in on. */
  zoomQueue: string[];
  /** Which screen comes after the form. */
  stage: 'form' | 'zoom' | 'start' | 'influences';
}

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : [];

function parseForm(input: unknown): FormDraft | null {
  if (typeof input !== 'object' || input === null) return null;
  const f = input as Record<string, unknown>;
  if (!FORM_STEPS.includes(f.step as FormStep)) return null;
  const ours = new Set(LIFE_AREAS.map((a) => a.name));
  const custom = strings(f.custom).filter((c) => c && cleanAreaName(c) === c && !ours.has(c)).slice(0, MAX_CUSTOM);
  const known = new Set([...ours, ...custom]);
  const areas = orderAreas(strings(f.areas).filter((a) => known.has(a)));
  const saved = typeof f.scores === 'object' && f.scores !== null ? (f.scores as Record<string, unknown>) : {};
  const scores: Record<string, number> = {};
  for (const a of known) {
    const v = saved[a];
    if (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 10) scores[a] = v;
  }
  // Never resume past what's filled in.
  let step = f.step as FormStep;
  if (areas.length === 0) step = 'choose';
  else if ((step === 'focus' || step === 'why') && areas.some((a) => scores[a] === undefined)) step = 'rate';
  const index = typeof f.index === 'number' && Number.isInteger(f.index) ? f.index : 0;
  return {
    step,
    areas,
    custom,
    scores,
    index: Math.max(0, Math.min(index, areas.length - 1)),
    focus: strings(f.focus).filter((a) => areas.includes(a)),
    whyNow: typeof f.whyNow === 'string' ? f.whyNow.slice(0, 1000) : '',
  };
}

/** Reads a saved draft; anything malformed is dropped rather than trusted. Null when there's nothing to resume. */
export function parseOnboardingDraft(input: unknown): OnboardingDraft | null {
  if (typeof input !== 'object' || input === null) return null;
  const d = input as Record<string, unknown>;
  const form = parseForm(d.form);
  const map = d.map == null ? null : parseLifeMap(d.map);
  if (!map) return form ? { form, map: null, zoomQueue: [], stage: 'form' } : null;
  const zoomQueue = strings(d.zoomQueue).filter((a) => a in AREA_PARTS && map.focus.includes(a));
  let stage: OnboardingDraft['stage'] =
    d.stage === 'zoom' || d.stage === 'start' || d.stage === 'influences' ? d.stage : 'form';
  if (stage === 'zoom' && zoomQueue.length === 0) stage = 'start';
  return { form, map, zoomQueue: stage === 'zoom' ? zoomQueue : [], stage };
}
