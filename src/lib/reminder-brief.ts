// What the app tells the coach so it can write the week's reminders: habits (with how they're
// going), the coming plan, their focus and why, and their tone. Built on the device, validated on the server.
import { dateKey } from './dates';
import type { Tone } from './influences';
import { habitStats } from './progress';
import type { ReminderSettings } from './reminders';
import type { AppData } from './types';
import { daysLabel } from './week';

export interface BriefHabit {
  id: string;
  name: string;
  area: string;
  days: string;
  time: string;
  when: string;
  tiny: string;
  obstacle: string;
  nextStep: string;
  doneLast7: number;
  plannedLast7: number;
  missedTwice: boolean;
}

export interface BriefTask {
  id: string;
  date: string;
  time: string;
  title: string;
  area: string;
}

export interface ReminderBrief {
  /** "YYYY-MM-DD" (the device's today). */
  today: string;
  /** Last day reminders cover. */
  until: string;
  habits: BriefHabit[];
  plan: BriefTask[];
  focus: string[];
  why: string;
  tone: Tone | null;
  checkinTime: string;
  quietStart: string;
  quietEnd: string;
}

const MAX_HABITS = 12;
const MAX_TASKS = 30;
const cut = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, n) : '');
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function buildBrief(data: AppData, settings: ReminderSettings, now: Date = new Date()): ReminderBrief {
  const today = dateKey(now);
  const end = new Date(now);
  end.setDate(end.getDate() + 6);
  const until = dateKey(end);
  const map = data.lifeMaps.at(-1);
  return {
    today,
    until,
    habits: data.habits.slice(0, MAX_HABITS).map((h) => {
      const s = habitStats(h, data.log);
      return {
        id: h.id,
        name: h.name,
        area: h.area,
        days: daysLabel(h.days),
        time: h.time,
        when: h.when,
        tiny: h.tiny,
        obstacle: h.obstacle,
        nextStep: h.nextStep ?? '',
        doneLast7: s.doneThisWeek,
        plannedLast7: s.plannedThisWeek,
        missedTwice: s.missedTwice,
      };
    }),
    plan: data.plan
      .filter((p) => !p.done && p.date >= today && p.date <= until)
      .slice(0, MAX_TASKS)
      .map((p) => ({ id: p.id, date: p.date, time: p.time, title: p.title, area: p.area })),
    focus: map?.focus ?? [],
    why: map?.whyNow ?? '',
    tone: data.influences?.tone ?? null,
    checkinTime: settings.checkinTime,
    quietStart: settings.quietStart,
    quietEnd: settings.quietEnd,
  };
}

/** Validate a brief from the app (untrusted input). Returns null if it isn't one. */
export function parseBrief(input: unknown): ReminderBrief | null {
  if (typeof input !== 'object' || input === null) return null;
  const b = input as Record<string, unknown>;
  if (typeof b.today !== 'string' || !DATE.test(b.today) || typeof b.until !== 'string' || !DATE.test(b.until)) return null;
  if (!Array.isArray(b.habits) || b.habits.length > MAX_HABITS) return null;
  if (!Array.isArray(b.plan) || b.plan.length > MAX_TASKS) return null;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(7, Math.round(v))) : 0);
  const time = (v: unknown, fallback = '') => (typeof v === 'string' && TIME.test(v) ? v : fallback);
  const habits = b.habits.map((h): BriefHabit | null => {
    if (typeof h !== 'object' || h === null) return null;
    const x = h as Record<string, unknown>;
    const id = cut(x.id, 40);
    const name = cut(x.name, 120);
    if (!id || !name) return null;
    return {
      id,
      name,
      area: cut(x.area, 40),
      days: cut(x.days, 60),
      time: time(x.time),
      when: cut(x.when, 200),
      tiny: cut(x.tiny, 200),
      obstacle: cut(x.obstacle, 200),
      nextStep: cut(x.nextStep, 200),
      doneLast7: num(x.doneLast7),
      plannedLast7: num(x.plannedLast7),
      missedTwice: x.missedTwice === true,
    };
  });
  const plan = b.plan.map((p): BriefTask | null => {
    if (typeof p !== 'object' || p === null) return null;
    const x = p as Record<string, unknown>;
    const id = cut(x.id, 40);
    const title = cut(x.title, 120);
    if (!id || !title || typeof x.date !== 'string' || !DATE.test(x.date)) return null;
    return { id, date: x.date, time: time(x.time), title, area: cut(x.area, 40) };
  });
  if (habits.some((h) => !h) || plan.some((p) => !p)) return null;
  const tone = b.tone === 'gentle' || b.tone === 'balanced' || b.tone === 'direct' ? b.tone : null;
  return {
    today: b.today,
    until: b.until,
    habits: habits as BriefHabit[],
    plan: plan as BriefTask[],
    focus: Array.isArray(b.focus) ? b.focus.slice(0, 3).map((f) => cut(f, 40)).filter(Boolean) : [],
    why: cut(b.why, 1000),
    tone,
    checkinTime: time(b.checkinTime, '20:00'),
    quietStart: time(b.quietStart, '22:00'),
    quietEnd: time(b.quietEnd, '07:00'),
  };
}

/** The brief as plain text for the model. */
export function briefText(b: ReminderBrief): string {
  const habits = b.habits.map(
    (h) =>
      `- id ${h.id}: ${h.name} (${h.area}; ${h.days}${h.time ? ` at ${h.time}` : ''})` +
      `${h.when ? `; their plan: "${h.when}"` : ''}${h.tiny ? `; tiny version: ${h.tiny}` : ''}` +
      `${h.obstacle ? `; obstacle → plan: ${h.obstacle}` : ''}${h.nextStep ? `; next step: ${h.nextStep}` : ''}` +
      `; done ${h.doneLast7} of ${h.plannedLast7} planned days this past week${h.missedTwice ? '; MISSED THE LAST TWO TIMES' : ''}`,
  );
  const plan = b.plan.map((p) => `- id ${p.id}: ${p.date}${p.time ? ` ${p.time}` : ''} — ${p.title} (${p.area})`);
  return [
    `Today: ${b.today}. Write for ${b.today} to ${b.until}.`,
    `Their focus areas: ${b.focus.join(', ') || '(not chosen)'}`,
    `Why they started, in their words: ${b.why || '(not given)'}`,
    `Coaching tone they chose: ${b.tone ?? 'balanced'}`,
    `Evening check-in time: ${b.checkinTime}. Quiet hours: ${b.quietStart}–${b.quietEnd}.`,
    `Habits:\n${habits.join('\n') || '(none yet)'}`,
    `One-off tasks this week:\n${plan.join('\n') || '(none)'}`,
  ].join('\n\n');
}
