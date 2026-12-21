import { runTick } from '@/server/accountability';

/**
 * POST (from pg_cron, every 5 minutes) → { users, sent, errors }.
 * Protected by a shared secret: the header x-cron-secret must equal ACCOUNTABILITY_CRON_SECRET.
 */
export async function POST(request: Request) {
  const secret = process.env.ACCOUNTABILITY_CRON_SECRET;
  const given = request.headers.get('x-cron-secret') ?? '';
  if (!secret || secret.length < 16 || given.length !== secret.length || !timingSafeEqual(given, secret)) {
    return Response.json({ error: 'Not allowed.' }, { status: 401 });
  }
  try {
    return Response.json(await runTick());
  } catch (e) {
    console.error('Tick failed', e instanceof Error ? e.message : e);
    return Response.json({ error: 'Tick failed.' }, { status: 500 });
  }
}

function timingSafeEqual(a: string, b: string): boolean {
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
