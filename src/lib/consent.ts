/**
 * Agreement to the terms, given on the welcome screen.
 *
 * Bump TERMS_VERSION whenever the terms change: everyone who agreed to an older version
 * sees the welcome screen again and agrees to the new one.
 */
export const TERMS_VERSION = '2026-11-26';

/**
 * Public terms & conditions page. Not live yet — set this once the website has the page.
 * While it is null the welcome screen says the terms page is coming soon.
 */
export const TERMS_URL: string | null = null;

/**
 * Crisis lines outside the US and Canada (where 988 works). We link to a directory that is
 * maintained and verified by others (ThroughLine) instead of keeping our own list of numbers,
 * which could go out of date.
 */
export const CRISIS_DIRECTORY_URL = 'https://findahelpline.com';

/**
 * Shows a short note under the privacy promise that the AI provider may use what's sent to
 * improve its products. Only true for a free-tier provider (e.g. Gemini's free key). Off now that
 * every user's coach goes through our server's paid OpenAI key, which doesn't train on API data.
 */
export const PROTOTYPE_AI_NOTICE = false;

/**
 * Shows the "While we're testing" note on the welcome screen: early testing, and what's sent to
 * OpenAI. Turn off (or reword) when the app leaves beta or the coach moves to another provider.
 */
export const TESTING_NOTICE = true;

export interface Consent {
  termsVersion: string;
  /** ISO timestamp of when they tapped "Yes, I agree". */
  agreedAt: string;
}

export function hasAgreed(consent: Consent | null): boolean {
  return consent?.termsVersion === TERMS_VERSION;
}

export function newConsent(now = new Date()): Consent {
  return { termsVersion: TERMS_VERSION, agreedAt: now.toISOString() };
}

/** Validates consent read back from storage; anything malformed counts as "not agreed". */
export function parseConsent(value: unknown): Consent | null {
  if (!value || typeof value !== 'object') return null;
  const { termsVersion, agreedAt } = value as Record<string, unknown>;
  if (typeof termsVersion !== 'string' || typeof agreedAt !== 'string') return null;
  if (Number.isNaN(Date.parse(agreedAt))) return null;
  return { termsVersion, agreedAt };
}
