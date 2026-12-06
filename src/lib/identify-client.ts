import { parseCandidate, type Candidate } from './influences';
import { authHeader } from './supabase';

/** Asks the app's server (/api/identify) who or what the user means. Validates the reply. */
export async function identify(text: string): Promise<Candidate[]> {
  const res = await fetch('/api/identify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(await authHeader()) },
    body: JSON.stringify({ text }),
  });
  const json = (await res.json().catch(() => ({}))) as { error?: string; matches?: unknown };
  if (!res.ok) throw new Error(json.error ?? `Lookup failed (HTTP ${res.status}).`);
  return Array.isArray(json.matches) ? json.matches.flatMap((m) => parseCandidate(m) ?? []) : [];
}
