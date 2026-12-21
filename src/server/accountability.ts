// Server-only: the accountability partner's loop and its conversations.
// - runTick(): every 5 minutes (pg_cron → /api/accountability/tick), for each user who turned it on,
//   work out what's due (src/lib/accountability.ts) and send it: push, text, Regroup offer, buddy text.
// - respond(): a notification button (Done / Later / Skip) from the app.
// - handleInboundSms(): a text reply from the user or their buddy.
// - saveSettings() / registerPushToken(): the app's settings screen.
// Code decides when and how often; the AI only rewrites the words of a few nudges.
import Anthropic from '@anthropic-ai/sdk';
import type { SupabaseClient } from '@supabase/supabase-js';

import {
  addDays,
  buddyInviteText,
  buddyText,
  CRISIS_SMS,
  HELP_SMS,
  isTimeZone,
  localClock,
  nameFromProfile,
  normalizePhone,
  nudgeText,
  planActions,
  regroupText,
  SMS_REPLY_HINT,
  smsIntent,
  smsInviteText,
  SNOOZE_MIN,
  type Action,
  type NudgeEvent,
} from '@/lib/accountability';
import { parseReminderSettings, DEFAULT_REMINDERS } from '@/lib/reminders';
import type { Habit, HabitLog, LogStatus } from '@/lib/types';
import type { PlanItem } from '@/lib/week';
import { admin } from '@/server/admin';
import { provider } from '@/server/coach';
import { identifyWithGemini } from '@/server/gemini';
import { identifyWithOpenAI } from '@/server/openai';
import { COMMITMENT_CATEGORY, sendPush, type PushMessage } from '@/server/push';
import { sendSms, smsConfigured } from '@/server/sms';

export interface AccountabilityRow {
  user_id: string;
  enabled: boolean;
  timezone: string;
  sms_phone: string | null;
  sms_status: 'off' | 'pending' | 'active' | 'stopped';
  sms_invited_at: string | null;
  sms_consent_at: string | null;
  buddy_name: string | null;
  buddy_phone: string | null;
  buddy_status: 'off' | 'pending' | 'active' | 'stopped';
  buddy_invited_at: string | null;
  buddy_consent_at: string | null;
  buddy_after_misses: number;
  buddy_shares_habit: boolean;
}

interface UserContext {
  row: AccountabilityRow;
  habits: Habit[];
  plan: PlanItem[];
  log: HabitLog;
  events: NudgeEvent[];
  tokens: string[];
  profile: string | null;
  tone: string;
  quietStart: string;
  quietEnd: string;
  discreet: boolean;
}

const db = (): SupabaseClient => {
  const c = admin();
  if (!c) throw new Error('SUPABASE_SECRET_KEY is not set on the server.');
  return c;
};

// ── Loading one user ──────────────────────────────────────────────────────────────────────────

async function loadContext(c: SupabaseClient, row: AccountabilityRow, now: Date): Promise<UserContext> {
  const today = localClock(row.timezone, now).date;
  const since = addDays(today, -8);
  const [habits, logs, plan, events, tokens, state] = await Promise.all([
    c.from('habits').select('data').eq('user_id', row.user_id),
    c.from('habit_logs').select('day, habit_id, status').eq('user_id', row.user_id).gte('day', since),
    c.from('plan_items').select('data').eq('user_id', row.user_id).gte('day', addDays(today, -1)).lte('day', today),
    c
      .from('nudge_events')
      .select('commitment, step, channel, status, detail, created_at')
      .eq('user_id', row.user_id)
      .gte('created_at', new Date(now.getTime() - 9 * 86400_000).toISOString()),
    c.from('push_tokens').select('token').eq('user_id', row.user_id),
    c.from('user_state').select('data').eq('user_id', row.user_id).eq('key', 'me').maybeSingle(),
  ]);
  const log: HabitLog = {};
  for (const l of (logs.data ?? []) as { day: string; habit_id: string; status: LogStatus }[])
    (log[String(l.day).slice(0, 10)] ??= {})[l.habit_id] = l.status;
  const data = (state.data?.data ?? {}) as { profile?: string | null; influences?: { tone?: string } | null; reminders?: unknown };
  const reminders = parseReminderSettings(data.reminders) ?? DEFAULT_REMINDERS;
  return {
    row,
    habits: ((habits.data ?? []) as { data: Habit }[]).map((h) => h.data).filter((h) => h && h.id),
    plan: ((plan.data ?? []) as { data: PlanItem }[]).map((p) => p.data).filter((p) => p && p.id),
    log,
    events: ((events.data ?? []) as (Omit<NudgeEvent, 'createdAt'> & { created_at: string })[]).map((e) => ({
      commitment: e.commitment,
      step: e.step,
      channel: e.channel,
      status: e.status,
      detail: e.detail,
      createdAt: e.created_at,
    })),
    tokens: ((tokens.data ?? []) as { token: string }[]).map((t) => t.token),
    profile: data.profile ?? null,
    tone: data.influences?.tone ?? 'balanced',
    quietStart: reminders.quietStart,
    quietEnd: reminders.quietEnd,
    discreet: reminders.discreet,
  };
}

/** Claim a step before sending it, so overlapping ticks never send it twice. False if already claimed. */
async function claim(
  c: SupabaseClient,
  userId: string,
  a: { commitment: string; step: string; channel: string },
  body: string | null,
  detail: Record<string, unknown> = {},
  status = 'sent',
): Promise<number | null> {
  const { data, error } = await c
    .from('nudge_events')
    .insert({ user_id: userId, commitment: a.commitment, step: a.step, channel: a.channel, body, status, detail })
    .select('id')
    .single();
  if (error) {
    if (error.code !== '23505') console.error('Could not record nudge', error.message);
    return null;
  }
  return (data as { id: number }).id;
}

const markFailed = (c: SupabaseClient, id: number, error: string) =>
  c.from('nudge_events').update({ status: 'failed', detail: { error: error.slice(0, 300) } }).eq('id', id);

// ── Words from the coach ──────────────────────────────────────────────────────────────────────

const NUDGE_PROMPT = `You are Theo, the coach in Eudaimonia, a life-coaching app. Write ONE short accountability message for the moment described. Reply with the message only.

- Under 140 characters, plain text, at most one emoji.
- Ask, don't command. Warm, specific, honest. No guilt, shame or threats; never mention streaks breaking.
- Use their own words (their plan, their why) when given.
- Match their tone: gentle = soft and encouraging; balanced = friendly and clear; direct = brief and straight, still kind.
- After misses, normalise it and offer the tiny version. Never mention crises, health conditions, weight or diet numbers.`;

let claude: Anthropic | null = null;

async function aiLine(user: string): Promise<string> {
  const run = async () => {
    if (provider() === 'openai') return identifyWithOpenAI(NUDGE_PROMPT, user, 300);
    if (provider() === 'gemini') return identifyWithGemini(NUDGE_PROMPT, user, 300);
    claude ??= new Anthropic();
    const r = await claude.messages.create({ model: 'claude-haiku-5-5', max_tokens: 200, system: NUDGE_PROMPT, messages: [{ role: 'user', content: user }] });
    return r.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('');
  };
  const timeout = new Promise<string>((resolve) => setTimeout(() => resolve(''), 6000));
  const text = await Promise.race([run().catch(() => ''), timeout]);
  return text.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').replace(/^"|"$/g, '').trim().slice(0, 160);
}

/** "## My eudaimonia" from their Vision Profile, briefly — their own words for why it matters. */
function visionLine(profile: string | null): string {
  const m = /##\s*My eudaimonia[^\n]*\n([\s\S]*?)(\n##|$)/i.exec(profile ?? '');
  return (m?.[1] ?? '').replace(/\s+/g, ' ').trim().slice(0, 400);
}

async function words(a: Action, u: UserContext): Promise<{ title: string; body: string }> {
  const buddyName = u.row.buddy_status === 'active' ? u.row.buddy_name : null;
  const fallback = a.kind === 'regroup' ? regroupText(u.habits.find((h) => h.id === a.habitId)?.name ?? 'This habit') : nudgeText(a, buddyName);
  if (u.discreet)
    return a.channel === 'sms'
      ? { title: '', body: `Eudaimonia: a check-in on today's plan. ${SMS_REPLY_HINT}` }
      : { title: 'Eudaimonia', body: a.kind === 'regroup' ? 'Your coach has a question for you.' : 'A reminder from your plan.' };
  // The AI writes only the moments where words matter most; the rest use the fixed lines.
  const wanted = a.kind === 'regroup' || a.step === 'follow' || a.step === 'sms';
  if (!wanted) return fallback;
  const h = u.habits.find((x) => x.id === a.habitId);
  const c = a.target;
  const moment =
    a.kind === 'regroup'
      ? `They've missed "${h?.name}" ${a.misses} times this week. Invite them (no pressure) to regroup and reshape it.`
      : a.step === 'follow'
        ? `"${c?.title}" was a little while ago (${c?.time}) and they haven't checked in. Ask how it went.`
        : `A text message: "${c?.title}" was at ${c?.time} and they haven't answered two nudges. Ask if it happened. Don't add reply instructions.`;
  const user = [
    `Moment: ${moment}`,
    h && `Their plan: ${h.when || '(none)'}. Tiny version: ${h.tiny || '(none)'}. What gets in the way: ${h.obstacle || '(unknown)'}.`,
    `Misses in the last 7 days: ${a.misses ?? 0}.`,
    `Tone: ${u.tone}.`,
    visionLine(u.profile) && `Their vision, in their words: ${visionLine(u.profile)}`,
    a.headsUp && buddyName && `Mention kindly that you'll let ${buddyName} know if today slips, as they asked.`,
  ]
    .filter(Boolean)
    .join('\n');
  const line = await aiLine(user);
  if (!line) return fallback;
  return a.channel === 'sms' ? { title: '', body: `Theo: ${line} ${SMS_REPLY_HINT}` } : { title: fallback.title, body: line };
}

// ── The tick ──────────────────────────────────────────────────────────────────────────────────

async function actFor(c: SupabaseClient, u: UserContext, now: Date): Promise<number> {
  const { row } = u;
  const actions = planActions({
    now,
    timeZone: row.timezone,
    habits: u.habits,
    plan: u.plan,
    log: u.log,
    events: u.events,
    quietStart: u.quietStart,
    quietEnd: u.quietEnd,
    sms: row.sms_status === 'active' && Boolean(row.sms_phone) && smsConfigured(),
    buddy: row.buddy_status === 'active' && Boolean(row.buddy_phone) && smsConfigured(),
    buddyAfterMisses: row.buddy_after_misses,
    push: u.tokens.length > 0,
  });
  let sent = 0;
  for (const a of actions) {
    if (a.kind === 'expire') {
      await claim(c, row.user_id, a, null, {}, 'skipped');
      continue;
    }

    if (a.kind === 'buddy') {
      const h = u.habits.find((x) => x.id === a.habitId);
      const body = buddyText(
        row.buddy_name || 'there',
        nameFromProfile(u.profile) ?? 'Your friend',
        row.buddy_shares_habit && h ? h.name : null,
      );
      const id = await claim(c, row.user_id, a, body);
      if (id === null) continue;
      const r = await sendSms(row.buddy_phone!, body);
      if (!r.ok) await markFailed(c, id, r.error ?? 'send failed');
      else sent++;
      continue;
    }

    const w = await words(a, u);
    const id = await claim(c, row.user_id, a, w.body);
    if (id === null) continue;

    if (a.channel === 'sms') {
      const r = await sendSms(row.sms_phone!, w.body);
      if (!r.ok) await markFailed(c, id, r.error ?? 'send failed');
      else sent++;
      continue;
    }

    const t = a.target;
    const data =
      a.kind === 'regroup'
        ? { url: `/?start=regroup&habit=${encodeURIComponent(a.habitId ?? '')}` }
        : { url: '/', commitment: a.commitment, kind: t?.kind, id: t?.id, date: t?.date };
    const messages: PushMessage[] = u.tokens.map((to) => ({
      to,
      title: w.title || 'Theo',
      body: w.body,
      data,
      categoryId: a.kind === 'nudge' ? COMMITMENT_CATEGORY : undefined,
    }));
    const r = await sendPush(messages);
    if (r.deadTokens.length) await c.from('push_tokens').delete().eq('user_id', row.user_id).in('token', r.deadTokens);
    if (!r.ok) await markFailed(c, id, 'push not delivered');
    else sent++;
  }
  return sent;
}

/** One pass over everyone who turned accountability on. */
export async function runTick(now = new Date()): Promise<{ users: number; sent: number; errors: number }> {
  const c = db();
  const { data, error } = await c.from('accountability').select('*').eq('enabled', true);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as AccountabilityRow[];
  let sent = 0;
  let errors = 0;
  for (let i = 0; i < rows.length; i += 5) {
    await Promise.all(
      rows.slice(i, i + 5).map(async (row) => {
        try {
          sent += await actFor(c, await loadContext(c, row, now), now);
        } catch (e) {
          errors++;
          console.error('Accountability tick failed for a user', e instanceof Error ? e.message : e);
        }
      }),
    );
  }
  return { users: rows.length, sent, errors };
}

// ── Replies: notification buttons and texts ─────────────────────────────────────────────────

export type Reply = 'done' | 'skip' | 'later';

/** Record Done / Skip / Later for a commitment. Texts also update the log (the app isn't involved). */
async function record(c: SupabaseClient, row: AccountabilityRow, commitment: string, reply: Reply, channel: 'app' | 'sms', writeLog: boolean) {
  const [kind, id, date] = commitment.split(':');
  if (reply === 'later') {
    const { data: prior } = await c.from('nudge_events').select('step').eq('user_id', row.user_id).eq('commitment', commitment).like('step', 'snooze%');
    const clock = localClock(row.timezone, new Date());
    // Minutes from midnight on the commitment's own day (it may have been yesterday).
    const dayOffset = date && date < clock.date ? 1440 : 0;
    await claim(c, row.user_id, { commitment, step: `snooze:${(prior?.length ?? 0) + 1}`, channel }, null, { until: clock.minutes + dayOffset + SNOOZE_MIN }, 'received');
    return;
  }
  await claim(c, row.user_id, { commitment, step: reply, channel }, null, {}, 'received');
  if (!writeLog) return;
  if (kind === 'habit' && id && date) {
    await c.from('habit_logs').upsert(
      { user_id: row.user_id, key: `${date}|${id}`, day: date, habit_id: id, status: reply === 'done' ? 'done' : 'missed', updated_at: new Date().toISOString() },
      { onConflict: 'user_id,key' },
    );
  } else if (kind === 'plan' && id && reply === 'done') {
    const { data } = await c.from('plan_items').select('data').eq('user_id', row.user_id).eq('key', id).maybeSingle();
    if (data) await c.from('plan_items').update({ done: true, data: { ...(data.data as object), done: true }, updated_at: new Date().toISOString() }).eq('user_id', row.user_id).eq('key', id);
  }
}

const COMMITMENT = /^(habit:[^:]+:\d{4}-\d{2}-\d{2}|plan:[^:]+)$/;

/** A Done / Later / Skip button on a notification. */
export async function respond(userId: string, commitment: string, reply: Reply): Promise<boolean> {
  if (!COMMITMENT.test(commitment)) return false;
  const c = db();
  const { data } = await c.from('accountability').select('*').eq('user_id', userId).maybeSingle();
  if (!data) return false;
  // The app logs it itself (and syncs); here it just stops the ladder straight away.
  await record(c, data as AccountabilityRow, commitment, reply, 'app', false);
  return true;
}

/** A text from someone. Returns the reply to send back, or null for none. */
export async function handleInboundSms(from: string, body: string): Promise<string | null> {
  const c = db();
  const intent = smsIntent(body);
  if (intent === 'crisis') return CRISIS_SMS;
  if (intent === 'help') return HELP_SMS;

  const { data: own } = await c.from('accountability').select('*').eq('sms_phone', from).limit(1);
  const { data: asBuddy } = await c.from('accountability').select('*').eq('buddy_phone', from).limit(5);
  const user = (own?.[0] ?? null) as AccountabilityRow | null;
  const buddyOf = (asBuddy ?? []) as AccountabilityRow[];
  const now = new Date().toISOString();

  if (intent === 'stop') {
    if (user) await c.from('accountability').update({ sms_status: 'stopped', updated_at: now }).eq('user_id', user.user_id);
    for (const b of buddyOf) await c.from('accountability').update({ buddy_status: 'stopped', updated_at: now }).eq('user_id', b.user_id);
    return null; // Twilio sends its own opt-out confirmation.
  }
  if (intent === 'start') {
    if (user?.sms_consent_at) await c.from('accountability').update({ sms_status: 'active', updated_at: now }).eq('user_id', user.user_id);
    for (const b of buddyOf.filter((x) => x.buddy_consent_at))
      await c.from('accountability').update({ buddy_status: 'active', updated_at: now }).eq('user_id', b.user_id);
    return null;
  }

  if (intent === 'yes') {
    if (user && user.sms_status === 'pending') {
      await c.from('accountability').update({ sms_status: 'active', sms_consent_at: now, updated_at: now }).eq('user_id', user.user_id);
      return `You're in. Theo will text when you haven't checked in on a plan (at most 2 a day, never in your quiet hours). ${SMS_REPLY_HINT} STOP to opt out.`;
    }
    const pending = buddyOf.filter((b) => b.buddy_status === 'pending');
    if (pending.length) {
      for (const b of pending)
        await c.from('accountability').update({ buddy_status: 'active', buddy_consent_at: now, updated_at: now }).eq('user_id', b.user_id);
      return "Thank you! You'll get at most one text a week, only when they're struggling. Reply STOP any time.";
    }
  }

  if (!user || user.sms_status !== 'active') {
    return buddyOf.length ? "Thanks. This number only gets the occasional buddy text. Reply STOP to opt out." : null;
  }

  // The user, answering a nudge: the most recent open one in the last 12 hours.
  const { data: recent } = await c
    .from('nudge_events')
    .select('commitment, step, created_at')
    .eq('user_id', user.user_id)
    .gte('created_at', new Date(Date.now() - 12 * 3600_000).toISOString())
    .order('created_at', { ascending: false })
    .limit(50);
  const events = (recent ?? []) as { commitment: string; step: string }[];
  const closed = new Set(events.filter((e) => ['done', 'skip', 'expired'].includes(e.step)).map((e) => e.commitment));
  const target = events.find((e) => COMMITMENT.test(e.commitment) && !closed.has(e.commitment))?.commitment;

  // "Did it happen?" — "yes" means done.
  const reply = intent === 'yes' ? 'done' : intent;
  if (reply === 'done' || reply === 'skip' || reply === 'later') {
    if (!target) return 'Nothing open right now. You can log anything in the app.';
    await record(c, user, target, reply, 'sms', true);
    if (reply === 'done') return 'Nice. Logged. Every one is a vote for who you’re becoming.';
    if (reply === 'skip') return "Logged as skipped. No guilt. What would make next time easier? You can tell me in the app.";
    return `Okay, I'll check back in ${SNOOZE_MIN} minutes.`;
  }
  return `I can only read short replies here. ${SMS_REPLY_HINT} To talk it through, open the app.`;
}

// ── Settings from the app ─────────────────────────────────────────────────────────────────────

export interface SettingsPatch {
  enabled?: boolean;
  timezone?: string;
  smsPhone?: string | null;
  buddyName?: string | null;
  buddyPhone?: string | null;
  buddyAfterMisses?: number;
  buddySharesHabit?: boolean;
  /** Send the opt-in text again (pending numbers). */
  resendInvite?: 'sms' | 'buddy';
}

export class SettingsError extends Error {}

const INVITE_GAP_MS = 5 * 60_000;

export async function getSettings(userId: string): Promise<AccountabilityRow | null> {
  const { data } = await db().from('accountability').select('*').eq('user_id', userId).maybeSingle();
  return (data as AccountabilityRow | null) ?? null;
}

export async function saveSettings(userId: string, p: SettingsPatch): Promise<AccountabilityRow> {
  const c = db();
  const current = (await getSettings(userId)) ?? ({
    user_id: userId,
    enabled: false,
    timezone: 'UTC',
    sms_phone: null,
    sms_status: 'off',
    sms_invited_at: null,
    sms_consent_at: null,
    buddy_name: null,
    buddy_phone: null,
    buddy_status: 'off',
    buddy_invited_at: null,
    buddy_consent_at: null,
    buddy_after_misses: 3,
    buddy_shares_habit: true,
  } satisfies AccountabilityRow);
  const next: AccountabilityRow = { ...current };
  const nowIso = new Date().toISOString();
  const invites: { to: string; text: string }[] = [];

  if (typeof p.enabled === 'boolean') next.enabled = p.enabled;
  if (p.timezone !== undefined) {
    if (!isTimeZone(p.timezone)) throw new SettingsError('Unknown time zone.');
    next.timezone = p.timezone;
  }
  if (typeof p.buddyAfterMisses === 'number') next.buddy_after_misses = Math.min(7, Math.max(2, Math.round(p.buddyAfterMisses)));
  if (typeof p.buddySharesHabit === 'boolean') next.buddy_shares_habit = p.buddySharesHabit;
  if (p.buddyName !== undefined) {
    const name = (p.buddyName ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40);
    next.buddy_name = name || null;
  }

  const takenByOther = async (phone: string) => {
    const { data } = await c.from('accountability').select('user_id').eq('sms_phone', phone).neq('user_id', userId).in('sms_status', ['pending', 'active']).limit(1);
    return Boolean(data?.length);
  };

  if (p.smsPhone !== undefined) {
    if (p.smsPhone === null || p.smsPhone === '') {
      Object.assign(next, { sms_phone: null, sms_status: 'off', sms_invited_at: null, sms_consent_at: null });
    } else {
      const phone = normalizePhone(p.smsPhone);
      if (!phone) throw new SettingsError('That phone number doesn’t look right. Include the country code if you’re outside North America.');
      if (phone !== current.sms_phone || current.sms_status === 'off' || current.sms_status === 'stopped') {
        if (!smsConfigured()) throw new SettingsError('Text messages aren’t set up on the server yet.');
        if (await takenByOther(phone)) throw new SettingsError('That number is already connected to another account.');
        Object.assign(next, { sms_phone: phone, sms_status: 'pending', sms_invited_at: nowIso, sms_consent_at: null });
        invites.push({ to: phone, text: smsInviteText() });
      }
    }
  }

  if (p.buddyPhone !== undefined) {
    if (p.buddyPhone === null || p.buddyPhone === '') {
      Object.assign(next, { buddy_phone: null, buddy_status: 'off', buddy_invited_at: null, buddy_consent_at: null });
    } else {
      const phone = normalizePhone(p.buddyPhone);
      if (!phone) throw new SettingsError('Your buddy’s number doesn’t look right.');
      if (phone === next.sms_phone) throw new SettingsError('Your buddy needs their own number.');
      if (!next.buddy_name) throw new SettingsError('Add your buddy’s first name too.');
      if (phone !== current.buddy_phone || current.buddy_status === 'off') {
        if (!smsConfigured()) throw new SettingsError('Text messages aren’t set up on the server yet.');
        Object.assign(next, { buddy_phone: phone, buddy_status: 'pending', buddy_invited_at: nowIso, buddy_consent_at: null });
        invites.push({ to: phone, text: buddyInviteText(next.buddy_name, await userName(c, userId)) });
      }
    }
  }

  if (p.resendInvite) {
    const which = p.resendInvite;
    const phone = which === 'sms' ? next.sms_phone : next.buddy_phone;
    const status = which === 'sms' ? next.sms_status : next.buddy_status;
    const last = which === 'sms' ? current.sms_invited_at : current.buddy_invited_at;
    if (phone && status === 'pending') {
      if (last && Date.now() - Date.parse(last) < INVITE_GAP_MS) throw new SettingsError('Just sent. Give it a few minutes.');
      if (which === 'sms') next.sms_invited_at = nowIso;
      else next.buddy_invited_at = nowIso;
      invites.push({ to: phone, text: which === 'sms' ? smsInviteText() : buddyInviteText(next.buddy_name ?? 'there', await userName(c, userId)) });
    }
  }

  const { error } = await c.from('accountability').upsert({ ...next, updated_at: nowIso }, { onConflict: 'user_id' });
  if (error) throw new Error(error.message);
  for (const inv of invites) {
    const r = await sendSms(inv.to, inv.text);
    if (!r.ok) throw new SettingsError(`Couldn’t send the text: ${r.error}`);
  }
  return next;
}

async function userName(c: SupabaseClient, userId: string): Promise<string> {
  const { data } = await c.from('user_state').select('vision_profile').eq('user_id', userId).eq('key', 'me').maybeSingle();
  return nameFromProfile((data as { vision_profile?: string } | null)?.vision_profile) ?? 'A friend of yours';
}

const PUSH_TOKEN = /^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,}\]$/;

export async function registerPushToken(userId: string, token: string, platform: string): Promise<boolean> {
  if (!PUSH_TOKEN.test(token)) return false;
  const c = db();
  // A phone signed in to a new account stops getting the old account's nudges.
  await c.from('push_tokens').delete().eq('token', token).neq('user_id', userId);
  const { error } = await c
    .from('push_tokens')
    .upsert({ user_id: userId, token, platform: platform.slice(0, 16), updated_at: new Date().toISOString() }, { onConflict: 'user_id,token' });
  return !error;
}

/** "Send a test from the server": a push to each of their devices. Returns how many were accepted. */
export async function testPush(userId: string): Promise<{ devices: number; ok: boolean }> {
  const c = db();
  const { data } = await c.from('push_tokens').select('token').eq('user_id', userId);
  const tokens = ((data ?? []) as { token: string }[]).map((t) => t.token);
  if (!tokens.length) return { devices: 0, ok: false };
  const r = await sendPush(
    tokens.map((to) => ({ to, title: 'Theo', body: 'Your accountability partner can reach this phone. 👋', data: { url: '/' } })),
  );
  if (r.deadTokens.length) await c.from('push_tokens').delete().eq('user_id', userId).in('token', r.deadTokens);
  return { devices: tokens.length - r.deadTokens.length, ok: r.ok };
}

export async function removePushToken(userId: string, token: string): Promise<void> {
  await db().from('push_tokens').delete().eq('user_id', userId).eq('token', token);
}
