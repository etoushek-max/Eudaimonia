import type Anthropic from '@anthropic-ai/sdk';

import type { AreaDetail } from './area-detail';
import type { Consent } from './consent';
import type { Influences } from './influences';
import type { LifeMap } from './life-map';
import type { Pulse } from './pulse';
import type { ReminderSettings } from './reminders';
import type { PlanItem } from './week';

/** Where a habit or task is filed: any life-map area (same names as LIFE_AREAS), or Other. */
export const AREAS = [
  'Body',
  'Mental health',
  'Relationships',
  'Time & attention',
  'Career',
  'Money',
  'Purpose & spirituality',
  'Contribution & service',
  'Home & environment',
  'Learning & growth',
  'Play & rest',
  'Other',
] as const;
export type Area = (typeof AREAS)[number];

export interface Habit {
  id: string;
  name: string;
  area: Area;
  /** 24-hour "HH:MM", or "" when unknown. */
  time: string;
  /** Days it runs on (0 = Sunday … 6 = Saturday); missing = every day. */
  days?: number[];
  /** The plan in the user's own words ("after I drop the kids at school"). */
  when: string;
  tiny: string;
  obstacle: string;
  /** Growth path: the next step up once the tiny version feels easy ("10 push-ups by January"). */
  nextStep?: string;
  createdAt: string;
}

export type LogStatus = 'done' | 'missed';

/** dateKey ("YYYY-MM-DD") -> habitId -> status */
export type HabitLog = Record<string, Record<string, LogStatus>>;

export type ChatMessage = Anthropic.Beta.BetaMessageParam;

export interface AppData {
  profile: string | null;
  profileUpdatedAt: string | null;
  habits: Habit[];
  log: HabitLog;
  /** Ongoing coach conversation (onboarding, chat, weekly review). */
  coachThread: ChatMessage[];
  /** One short check-in conversation per day. */
  checkins: Record<string, ChatMessage[]>;
  /** Every life map taken, oldest first; the last one is current. */
  lifeMaps: LifeMap[];
  /** "Zoom in" breakdowns of life-map areas into parts, oldest first. */
  areaDetails: AreaDetail[];
  /** Flourishing pulses, oldest first (six 1–10 scores, weekly at the look-back). */
  pulses: Pulse[];
  /** One-off plan items for the week (from the coach's weekly plan or added by hand). */
  plan: PlanItem[];
  /** "Make it yours": who they love, dislike and learn from, plus preferred tone. */
  influences: Influences | null;
  /** Agreement to the terms on the welcome screen; null until they agree. */
  consent: Consent | null;
  /** When Theo's tour of the tabs was finished or skipped; null shows it (after setup). */
  tourDoneAt: string | null;
  /** When they last answered Theo's weekly look-back (so it comes once a week, whatever else changes). */
  lookBackAt: string | null;
  /** Check-ins, nudges and the coach's own reminders; null until they turn them on. */
  reminders: ReminderSettings | null;
}

export const EMPTY_DATA: AppData = {
  profile: null,
  profileUpdatedAt: null,
  habits: [],
  log: {},
  coachThread: [],
  checkins: {},
  lifeMaps: [],
  areaDetails: [],
  pulses: [],
  plan: [],
  influences: null,
  consent: null,
  tourDoneAt: null,
  lookBackAt: null,
  reminders: null,
};
