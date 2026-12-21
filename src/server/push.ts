// Server-only: send push notifications through Expo's push service.
// https://docs.expo.dev/push-notifications/sending-notifications/
const ENDPOINT = 'https://exp.host/--/api/v2/push/send';

/** Must match the category the app registers (src/lib/notifications.ts). */
export const COMMITMENT_CATEGORY = 'commitment';
export const PUSH_CHANNEL = 'reminders';

export interface PushMessage {
  to: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  categoryId?: string;
}

export interface PushResult {
  ok: boolean;
  /** Tokens Expo says no longer work: stop sending to them. */
  deadTokens: string[];
}

export async function sendPush(messages: PushMessage[]): Promise<PushResult> {
  if (!messages.length) return { ok: true, deadTokens: [] };
  const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (process.env.EXPO_ACCESS_TOKEN) headers.Authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`;
  const dead: string[] = [];
  let ok = false;
  for (let i = 0; i < messages.length; i += 100) {
    const batch = messages.slice(i, i + 100).map((m) => ({
      ...m,
      sound: 'default',
      channelId: PUSH_CHANNEL,
      priority: 'high',
      // A nudge that arrives hours late is worse than none.
      ttl: 60 * 60,
    }));
    try {
      const res = await fetch(ENDPOINT, { method: 'POST', headers, body: JSON.stringify(batch) });
      const json = (await res.json().catch(() => null)) as { data?: { status: string; details?: { error?: string } }[] } | null;
      (json?.data ?? []).forEach((ticket, n) => {
        if (ticket.status === 'ok') ok = true;
        else if (ticket.details?.error === 'DeviceNotRegistered') dead.push(batch[n].to);
      });
    } catch (e) {
      console.error('Push failed', e instanceof Error ? e.message : e);
    }
  }
  return { ok, deadTokens: dead };
}
