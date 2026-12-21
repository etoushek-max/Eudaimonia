import { admin } from '@/server/admin';
import { requireUser } from '@/server/auth';
import {
  getSettings,
  registerPushToken,
  removePushToken,
  respond,
  saveSettings,
  SettingsError,
  testPush,
  type AccountabilityRow,
  type SettingsPatch,
} from '@/server/accountability';
import { smsConfigured } from '@/server/sms';

const bad = (message: string, status = 400) => Response.json({ error: message }, { status });

/** What the app shows: no internal timestamps beyond what it needs. */
function view(row: AccountabilityRow | null) {
  return {
    smsAvailable: smsConfigured(),
    enabled: row?.enabled ?? false,
    timezone: row?.timezone ?? null,
    smsPhone: row?.sms_phone ?? null,
    smsStatus: row?.sms_status ?? 'off',
    buddyName: row?.buddy_name ?? null,
    buddyPhone: row?.buddy_phone ?? null,
    buddyStatus: row?.buddy_status ?? 'off',
    buddyAfterMisses: row?.buddy_after_misses ?? 3,
    buddySharesHabit: row?.buddy_shares_habit ?? true,
  };
}

async function signedIn(request: Request): Promise<string | Response> {
  const caller = await requireUser(request);
  if (caller instanceof Response) return caller;
  if (!caller.userId) return bad('Sign in to use your accountability partner.', 401);
  if (!admin()) return bad('The accountability partner isn’t set up on the server yet.', 503);
  return caller.userId;
}

/** GET → the signed-in user's accountability settings. */
export async function GET(request: Request) {
  const userId = await signedIn(request);
  if (userId instanceof Response) return userId;
  return Response.json(view(await getSettings(userId)));
}

/**
 * POST { action: 'settings', patch } | { action: 'token', token, platform } | { action: 'untoken', token }
 *    | { action: 'respond', commitment, reply: 'done' | 'skip' | 'later' } | { action: 'testpush' }
 */
export async function POST(request: Request) {
  const userId = await signedIn(request);
  if (userId instanceof Response) return userId;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return bad('Invalid JSON.');
  }

  try {
    switch (body.action) {
      case 'settings': {
        const p = (typeof body.patch === 'object' && body.patch ? body.patch : {}) as Record<string, unknown>;
        const patch: SettingsPatch = {};
        if (typeof p.enabled === 'boolean') patch.enabled = p.enabled;
        if (typeof p.timezone === 'string') patch.timezone = p.timezone;
        if (typeof p.smsPhone === 'string' || p.smsPhone === null) patch.smsPhone = p.smsPhone as string | null;
        if (typeof p.buddyName === 'string' || p.buddyName === null) patch.buddyName = p.buddyName as string | null;
        if (typeof p.buddyPhone === 'string' || p.buddyPhone === null) patch.buddyPhone = p.buddyPhone as string | null;
        if (typeof p.buddyAfterMisses === 'number') patch.buddyAfterMisses = p.buddyAfterMisses;
        if (typeof p.buddySharesHabit === 'boolean') patch.buddySharesHabit = p.buddySharesHabit;
        if (p.resendInvite === 'sms' || p.resendInvite === 'buddy') patch.resendInvite = p.resendInvite;
        return Response.json(view(await saveSettings(userId, patch)));
      }
      case 'token': {
        if (typeof body.token !== 'string') return bad('Missing token.');
        const ok = await registerPushToken(userId, body.token, typeof body.platform === 'string' ? body.platform : '');
        return ok ? Response.json({ ok }) : bad('Invalid push token.');
      }
      case 'untoken': {
        if (typeof body.token === 'string') await removePushToken(userId, body.token);
        return Response.json({ ok: true });
      }
      case 'testpush':
        return Response.json(await testPush(userId));
      case 'respond': {
        const reply = body.reply;
        if (typeof body.commitment !== 'string' || (reply !== 'done' && reply !== 'skip' && reply !== 'later')) return bad('Invalid reply.');
        return Response.json({ ok: await respond(userId, body.commitment, reply) });
      }
      default:
        return bad('Unknown action.');
    }
  } catch (e) {
    if (e instanceof SettingsError) return bad(e.message);
    console.error('Accountability error', e instanceof Error ? e.message : e);
    return bad('Something went wrong. Try again in a moment.', 500);
  }
}
