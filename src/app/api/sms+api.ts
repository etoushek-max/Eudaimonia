import { handleInboundSms } from '@/server/accountability';
import { twiml, validTwilioSignature } from '@/server/sms';

/**
 * Twilio's webhook for incoming texts (set it on the number: "A message comes in" → POST
 * https://<your host>/api/sms). Only requests signed with our Twilio auth token are accepted.
 */
export async function POST(request: Request) {
  // Twilio posts application/x-www-form-urlencoded.
  const raw = await request.text().catch(() => null);
  if (raw === null) return new Response('Bad request', { status: 400 });
  const params = Object.fromEntries(new URLSearchParams(raw)) as Record<string, string>;
  // The URL Twilio signed: the public one (set TWILIO_WEBHOOK_URL if a proxy changes request.url).
  const url = process.env.TWILIO_WEBHOOK_URL ?? request.url;
  if (!(await validTwilioSignature(url, params, request.headers.get('x-twilio-signature')))) {
    return new Response('Forbidden', { status: 403 });
  }
  const from = params.From ?? '';
  const body = (params.Body ?? '').slice(0, 500);
  if (!from) return twiml();
  try {
    const reply = await handleInboundSms(from, body);
    return twiml(reply ?? undefined);
  } catch (e) {
    console.error('Inbound SMS failed', e instanceof Error ? e.message : e);
    return twiml();
  }
}
