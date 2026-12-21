// The accountability partner, the pure part: what the server should do for one user right now.
// Every few minutes the server (src/server/accountability.ts) loads each user's habits, plan, log and
// what it has already sent, and asks planActions() which nudges are due. No network here, so it can
// be tested on its own (tests/accountability.test.ts).
//
// The ladder: the more support someone needs with a habit, the earlier the first nudge comes and the
// closer the follow-ups are to the time. Push first, then a text (only if they opted in). After
// repeated misses it stops pushing harder and offers a Regroup instead, and only if they set one up,
// texts their buddy once.
import { isScheduled, type PlanItem } from './week';
import type { Habit, HabitLog } from './types';

export type Channel = 'push' | 'sms' | 'buddy' | 'none';
export type SupportLevel = 0 | 1 | 2 | 3;

/** One rung of the ladder: a nudge at `offset` minutes from the commitment's time. */
export interface Rung {
  step: 'pre' | 'pre2' | 'start' | 'follow' | 'sms';
  offset: number;
  channel: 'push' | 'sms';
}

/** How long after a rung's time it may still go out (a late tick shouldn't send a stale nudge). */
export const GRACE_MIN = 15;
/** After this long with no Done or Skip, the commitment counts as no response (a miss). */
export const EXPIRE_MIN = 180;
/** At most this many texts to the user in one day. */
export const MAX_SMS_PER_DAY = 2;
/** Misses in the last 7 days that bring a Regroup offer. */
export const REGROUP_AFTER_MISSES = 3;
/** After a Regroup offer, don't push harder for this many days unless they get back on track. */
export const REGROUP_COOL_DAYS = 3;
export const SNOOZE_MIN = 30;

/**
 * 0 = it's sticking: one nudge at the time.
 * 1 = normal: at the time, a follow-up, then a text.
 * 2 = missed last time: a heads-up an hour before as well.
 * 3 = missed twice in a row: closer to the time all round.
 */
export function ladder(level: SupportLevel, sms: boolean): Rung[] {
  const rungs: Rung[] =
    level === 0
      ? [{ step: 'start', offset: 0, channel: 'push' }]
      : level === 1
        ? [
            { step: 'start', offset: 0, channel: 'push' },
            { step: 'follow', offset: 30, channel: 'push' },
            { step: 'sms', offset: 60, channel: 'sms' },
          ]
        : level === 2
          ? [
              { step: 'pre', offset: -60, channel: 'push' },
              { step: 'start', offset: 0, channel: 'push' },
              { step: 'follow', offset: 30, channel: 'push' },
              { step: 'sms', offset: 60, channel: 'sms' },
            ]
          : [
              { step: 'pre', offset: -60, channel: 'push' },
              { step: 'pre2', offset: -15, channel: 'push' },
              { step: 'start', offset: 0, channel: 'push' },
              { step: 'follow', offset: 20, channel: 'push' },
              { step: 'sms', offset: 45, channel: 'sms' },
            ];
  return sms ? rungs : rungs.filter((r) => r.channel !== 'sms');
}

// ── Time ──────────────────────────────────────────────────────────────────────────────────────

/** The user's local date ("YYYY-MM-DD") and minutes since midnight, in their time zone. */
export function localClock(timeZone: string, now: Date): { date: string; minutes: number } {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
  } catch {
    return localClock('UTC', now);
  }
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, minutes: Number(get('hour')) * 60 + Number(get('minute')) };
}

export function isTimeZone(tz: unknown): tz is string {
  if (typeof tz !== 'string' || !tz || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** "YYYY-MM-DD" plus n days. */
export function addDays(key: string, n: number): string {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** True if a minute of the day falls in the quiet window (which may run over midnight). */
export function quietAt(minutes: number, start: string, end: string): boolean {
  const t = ((minutes % 1440) + 1440) % 1440;
  const [s, e] = [toMinutes(start), toMinutes(end)];
  return s <= e ? t >= s && t < e : t >= s || t < e;
}

// ── Commitments ───────────────────────────────────────────────────────────────────────────────

export interface Commitment {
  /** 'habit:<id>:<date>' or 'plan:<id>' — the key nudge_events are stored under. */
  key: string;
  kind: 'habit' | 'plan';
  id: string;
  title: string;
  date: string;
  time: string;
  minutes: number;
  habit?: Habit;
}

export const habitKey = (habitId: string, date: string) => `habit:${habitId}:${date}`;
export const planKey = (planId: string) => `plan:${planId}`;

/** Habits and one-off plan items with a set time on this day. */
export function commitmentsOn(date: string, habits: Habit[], plan: PlanItem[]): Commitment[] {
  const out: Commitment[] = [];
  for (const h of habits) {
    if (!TIME.test(h.time) || !isScheduled(h, date)) continue;
    if (h.createdAt && h.createdAt.slice(0, 10) > date) continue;
    out.push({ key: habitKey(h.id, date), kind: 'habit', id: h.id, title: h.name, date, time: h.time, minutes: toMinutes(h.time), habit: h });
  }
  for (const p of plan) {
    if (p.date !== date || !TIME.test(p.time)) continue;
    out.push({ key: planKey(p.id), kind: 'plan', id: p.id, title: p.title, date, time: p.time, minutes: toMinutes(p.time) });
  }
  return out;
}

// ── What has happened ─────────────────────────────────────────────────────────────────────────

export interface NudgeEvent {
  commitment: string;
  step: string;
  channel: Channel | 'app';
  createdAt: string;
  status?: string;
  /** For snoozes: { until: minutes from midnight on the commitment's day }. */
  detail?: Record<string, unknown>;
}

export type Outcome = 'done' | 'missed' | 'open';

/** Done or skipped, from the app's log or from a reply (text or notification button) not yet synced. */
export function outcomeOf(c: Commitment, log: HabitLog, plan: PlanItem[], events: NudgeEvent[]): Outcome {
  const mine = events.filter((e) => e.commitment === c.key);
  if (c.kind === 'habit') {
    const s = log[c.date]?.[c.id];
    if (s === 'done') return 'done';
    if (s === 'missed') return 'missed';
  } else if (plan.find((p) => p.id === c.id)?.done) return 'done';
  if (mine.some((e) => e.step === 'done')) return 'done';
  if (mine.some((e) => e.step === 'skip')) return 'missed';
  return 'open';
}

/**
 * How a habit went on each of its scheduled days in the 7 days before `today` (oldest first).
 * 'missed' = logged as missed, skipped, or no response by the end of its window. Days with nothing
 * known (no time set, before accountability was on) are left out.
 */
export function history(habit: Habit, today: string, log: HabitLog, events: NudgeEvent[], days = 7): ('done' | 'missed')[] {
  const out: ('done' | 'missed')[] = [];
  for (let i = days; i >= 1; i--) {
    const date = addDays(today, -i);
    if (!isScheduled(habit, date) || (habit.createdAt && habit.createdAt.slice(0, 10) > date)) continue;
    const key = habitKey(habit.id, date);
    const s = log[date]?.[habit.id];
    const ev = events.filter((e) => e.commitment === key);
    if (s === 'done' || ev.some((e) => e.step === 'done')) out.push('done');
    else if (s === 'missed' || ev.some((e) => e.step === 'skip' || e.step === 'expired')) out.push('missed');
  }
  return out;
}

/** How much support a habit needs right now (see ladder). */
export function supportLevel(past: ('done' | 'missed')[]): SupportLevel {
  const last = past.at(-1);
  const before = past.at(-2);
  if (last === 'missed' && before === 'missed') return 3;
  if (last === 'missed') return 2;
  if (past.length >= 5 && past.filter((x) => x === 'done').length >= Math.ceil(past.length * 0.7)) return 0;
  return 1;
}

// ── The plan for this tick ────────────────────────────────────────────────────────────────────

export interface AccountabilityInput {
  now: Date;
  timeZone: string;
  habits: Habit[];
  plan: PlanItem[];
  log: HabitLog;
  /** Recent events for this user (the last 8 days is plenty). */
  events: NudgeEvent[];
  quietStart: string;
  quietEnd: string;
  /** Can we text them? (They replied YES and haven't said STOP.) */
  sms: boolean;
  /** Can we text their buddy? (The buddy replied YES and hasn't said STOP.) */
  buddy: boolean;
  buddyAfterMisses: number;
  /** Can we push to them? (A device is registered.) */
  push: boolean;
}

export type ActionKind = 'nudge' | 'expire' | 'regroup' | 'buddy';

export interface Action {
  kind: ActionKind;
  commitment: string;
  step: string;
  channel: Channel;
  target: Commitment | null;
  habitId?: string;
  level?: SupportLevel;
  /** Their buddy will hear about it if this one is missed too (so tell them, kindly, first). */
  headsUp?: boolean;
  /** Misses in the last 7 days, for the message. */
  misses?: number;
}

const eventDate = (e: NudgeEvent, tz: string) => localClock(tz, new Date(e.createdAt)).date;

export function planActions(input: AccountabilityInput): Action[] {
  const { now, timeZone: tz, habits, plan, log, events } = input;
  const { date: today, minutes } = localClock(tz, now);
  const yesterday = addDays(today, -1);
  const quietNow = quietAt(minutes, input.quietStart, input.quietEnd);
  const actions: Action[] = [];
  let smsLeft =
    MAX_SMS_PER_DAY - events.filter((e) => e.channel === 'sms' && e.status !== 'failed' && e.status !== 'received' && eventDate(e, tz) === today).length;

  // Per habit: how it's been going (for the ladder, Regroup and buddy).
  const misses7 = new Map<string, number>();
  const level = new Map<string, SupportLevel>();
  for (const h of habits) {
    const past = history(h, today, log, events);
    // Today's own miss, if it has already happened, counts toward Regroup and the buddy.
    const todayKey = habitKey(h.id, today);
    const todayMissed =
      log[today]?.[h.id] === 'missed' || events.some((e) => e.commitment === todayKey && (e.step === 'skip' || e.step === 'expired'));
    // "The last 7 days" = the 6 before today, plus today.
    const lastSix = history(h, today, log, events, 6);
    misses7.set(h.id, lastSix.filter((x) => x === 'missed').length + (todayMissed ? 1 : 0));
    let l = supportLevel(past);
    // After a Regroup offer, stop pushing harder until they've done it once since.
    const regroup = events
      .filter((e) => e.commitment.startsWith(`regroup:${h.id}:`))
      .map((e) => e.commitment.split(':')[2])
      .sort()
      .at(-1);
    if (regroup && regroup >= addDays(today, -REGROUP_COOL_DAYS) && past.at(-1) !== 'done' && l > 1) l = 1;
    level.set(h.id, l);
  }
  const cooling = (habitId: string) =>
    events.some((e) => {
      const d = e.commitment.startsWith(`regroup:${habitId}:`) ? e.commitment.split(':')[2] : '';
      return d && d >= addDays(today, -REGROUP_COOL_DAYS);
    });

  // Today's commitments, and yesterday's (a late one can run past midnight).
  for (const [date, offsetDay] of [
    [yesterday, 1440],
    [today, 0],
  ] as const) {
    const nowRel = minutes + offsetDay;
    for (const c of commitmentsOn(date, habits, plan)) {
      if (outcomeOf(c, log, plan, events) !== 'open') continue;
      const mine = events.filter((e) => e.commitment === c.key);
      const sent = new Set(mine.map((e) => e.step));

      // No response by the end of the window: a miss (only if we were following this one).
      if (nowRel >= c.minutes + EXPIRE_MIN) {
        if (c.kind === 'habit' && !sent.has('expired') && mine.some((e) => e.channel === 'push' || e.channel === 'sms'))
          actions.push({ kind: 'expire', commitment: c.key, step: 'expired', channel: 'none', target: c, habitId: c.id });
        continue;
      }

      const l = c.kind === 'habit' ? (level.get(c.id) ?? 1) : 1;
      const smsOk = input.sms && !(c.kind === 'habit' && cooling(c.id));
      const rungs = ladder(l, smsOk).filter((r) => (r.channel === 'push' ? input.push : true));

      // Snoozed: skip rungs before the snooze ends and nudge once when it does.
      const snoozes = mine.filter((e) => e.step.startsWith('snooze'));
      const until = Math.max(-Infinity, ...snoozes.map((e) => Number(e.detail?.until)).filter(Number.isFinite));
      const due: Action[] = [];
      for (const r of rungs) {
        const t = c.minutes + r.offset;
        if (sent.has(r.step) || t < until) continue;
        if (nowRel < t || nowRel >= t + GRACE_MIN) continue;
        if (quietAt(t, input.quietStart, input.quietEnd)) continue;
        if (r.channel === 'sms' && smsLeft <= 0) continue;
        const misses = c.kind === 'habit' ? (misses7.get(c.id) ?? 0) : 0;
        due.push({
          kind: 'nudge',
          commitment: c.key,
          step: r.step,
          channel: r.channel,
          target: c,
          habitId: c.kind === 'habit' ? c.id : undefined,
          level: l,
          misses,
          headsUp: input.buddy && c.kind === 'habit' && r.step === 'start' && misses === input.buddyAfterMisses - 1,
        });
      }
      if (Number.isFinite(until) && input.push) {
        const step = `after-snooze:${snoozes.length}`;
        if (!sent.has(step) && nowRel >= until && nowRel < until + GRACE_MIN && !quietAt(until, input.quietStart, input.quietEnd))
          due.push({ kind: 'nudge', commitment: c.key, step, channel: 'push', target: c, habitId: c.kind === 'habit' ? c.id : undefined, level: l });
      }
      // One message per commitment per tick: the latest one due.
      const pick = due.at(-1);
      if (pick) {
        if (pick.channel === 'sms') smsLeft--;
        actions.push(pick);
      }
    }
  }

  if (quietNow) return actions;

  for (const h of habits) {
    const misses = misses7.get(h.id) ?? 0;
    const recent = (prefix: string, days: number) =>
      events.some((e) => e.commitment.startsWith(prefix) && (e.commitment.split(':')[2] ?? '') > addDays(today, -days));

    // Repeated misses: stop escalating, offer to Regroup (once a week per habit).
    if (misses >= REGROUP_AFTER_MISSES && input.push && !recent(`regroup:${h.id}:`, 7))
      actions.push({ kind: 'regroup', commitment: `regroup:${h.id}:${today}`, step: 'push', channel: 'push', target: null, habitId: h.id, misses });

    // Their buddy, if they asked for one: once a week per habit, right after the miss that crosses the line.
    const justMissed =
      log[today]?.[h.id] === 'missed' ||
      events.some(
        (e) =>
          (e.commitment === habitKey(h.id, today) || e.commitment === habitKey(h.id, yesterday)) &&
          (e.step === 'skip' || e.step === 'expired') &&
          eventDate(e, tz) === today,
      );
    if (input.buddy && misses >= input.buddyAfterMisses && justMissed && !recent(`buddy:${h.id}:`, 7))
      actions.push({ kind: 'buddy', commitment: `buddy:${h.id}:${today}`, step: 'sms', channel: 'buddy', target: null, habitId: h.id, misses });
  }
  return actions;
}

// ── Words (the server's AI can rewrite nudges; these are the fallback and the fixed texts) ────

const clip = (s: string, n = 160) => (s.length <= n ? s : `${s.slice(0, n - 1).trimEnd()}…`);
const fmt = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`;
};

export const SMS_REPLY_HINT = 'Reply DONE, LATER or SKIP.';

/** The fallback words for a nudge (also what the AI is asked to improve on). */
export function nudgeText(a: Action, buddyName?: string | null): { title: string; body: string } {
  const c = a.target;
  if (!c) return { title: 'Theo', body: '' };
  const h = c.habit;
  const at = fmt(c.time);
  switch (a.step) {
    case 'pre':
      return { title: c.title, body: clip(h?.when ? `${at} today. Your plan: ${h.when}.` : `Coming up at ${at}. Ready?`) };
    case 'pre2':
      return { title: c.title, body: clip(`In 15 minutes.${h?.tiny ? ` Even the tiny version counts: ${h.tiny}.` : ''}`) };
    case 'start':
      return {
        title: c.title,
        body: clip(
          `It's ${at}. ${h?.tiny ? `Even just ${h.tiny} counts.` : 'You planned this one.'}${
            a.headsUp && buddyName ? ` If today slips, I'll let ${buddyName} know, like you asked.` : ''
          }`,
          200,
        ),
      };
    case 'follow':
      return { title: c.title, body: `How did it go? Tap Done, or Later if you're on your way.` };
    case 'sms':
      return { title: '', body: clip(`Theo from Eudaimonia: ${c.title} was at ${at}. Did it happen? ${SMS_REPLY_HINT}`, 200) };
    default:
      return { title: c.title, body: `Snooze's up. Still on?` };
  }
}

export function regroupText(habitName: string): { title: string; body: string } {
  return {
    title: 'Theo',
    body: clip(`${habitName} hasn't been fitting lately. That's information, not failure. Want to regroup and reshape it?`),
  };
}

/** The one text a buddy gets. It invites them to support, never reports detail. */
export function buddyText(buddyName: string, userName: string, habitName: string | null): string {
  return clip(
    `Hi ${buddyName}, it's Eudaimonia, the coaching app ${userName} uses. ${userName} asked me to let you know when ${
      habitName ? `${habitName} gets` : 'their goal gets'
    } hard. It's been a tough week. Maybe check in, or offer to join them? Reply STOP to opt out.`,
    320,
  );
}

export function smsInviteText(): string {
  return 'Eudaimonia: reply YES to get accountability texts from your coach Theo (at most 2 a day). Msg & data rates may apply. Reply STOP to opt out, HELP for help.';
}

export function buddyInviteText(buddyName: string, userName: string): string {
  return clip(
    `Hi ${buddyName}, ${userName} would like you as their accountability buddy on Eudaimonia, a coaching app. You'd get at most one text a week, only if they're struggling. Reply YES to agree, STOP to opt out.`,
    320,
  );
}

/** Their name from the Vision Profile heading ("# Vision Profile — Ethan"), or null. */
export function nameFromProfile(profile: string | null | undefined): string | null {
  const m = /^#\s*Vision Profile\s*[—–-]\s*(.+)$/m.exec(profile ?? '');
  const name = m?.[1]?.trim().split(/\s+/)[0];
  return name && name.length <= 30 && !name.startsWith('<') ? name : null;
}

// ── Replies (text messages) ───────────────────────────────────────────────────────────────────

export type SmsIntent = 'stop' | 'start' | 'help' | 'yes' | 'done' | 'skip' | 'later' | 'crisis' | 'other';

const CRISIS = /\b(suicid\w*|kill (my ?self|me)|end (my|it all)|want to die|self[- ]?harm|hurt(ing)? myself)\b/i;

export function smsIntent(body: string): SmsIntent {
  const text = body.trim();
  if (CRISIS.test(text)) return 'crisis';
  const w = text.toLowerCase().replace(/[^a-z✅👍 ]/g, ' ').trim().split(/\s+/)[0] ?? '';
  if (['stop', 'stopall', 'unsubscribe', 'cancel', 'end', 'quit', 'optout', 'revoke'].includes(w)) return 'stop';
  if (['start', 'unstop'].includes(w)) return 'start';
  if (['help', 'info'].includes(w)) return 'help';
  if (['yes', 'y', 'yep', 'yeah', 'ok', 'okay', 'agree', 'sure'].includes(w)) return 'yes';
  if (['done', 'did', 'd', 'finished', 'completed', '✅', '👍'].includes(w) || /^(✅|👍)/.test(text)) return 'done';
  if (['skip', 'skipped', 'no', 'nope', 'missed', 'cant', 'not'].includes(w)) return 'skip';
  if (['later', 'snooze', 'soon', 'l', 'omw', 'wait'].includes(w)) return 'later';
  return 'other';
}

export const CRISIS_SMS =
  "I'm really glad you told me. I'm not able to help with this by text, but people are, right now: call or text 988 (US & Canada), or 911 if you're in danger. Please reach out to someone you trust too.";
export const HELP_SMS = 'Eudaimonia accountability texts from your coach Theo. Reply DONE, LATER or SKIP to a nudge. Reply STOP to opt out. Msg & data rates may apply.';

export const E164 = /^\+[1-9]\d{7,14}$/;

/** "(416) 555-0123" -> "+14165550123" (North American numbers without a country code get +1). */
export function normalizePhone(input: string): string | null {
  const t = input.trim();
  const digits = t.replace(/\D/g, '');
  const out = t.startsWith('+') ? `+${digits}` : digits.length === 10 ? `+1${digits}` : digits.length === 11 && digits.startsWith('1') ? `+${digits}` : `+${digits}`;
  return E164.test(out) ? out : null;
}
