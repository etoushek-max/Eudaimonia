// Reading the result of an OAuth redirect (Google sign-in). Pure, so it can be tested.

/** Tokens Supabase puts on the redirect URL (after # or ?). */
export function tokensFromUrl(url: string): { access_token: string; refresh_token: string } | { error: string } | null {
  const params = new URLSearchParams();
  for (const part of [url.split('#')[1], url.split('?')[1]?.split('#')[0]]) {
    if (part) new URLSearchParams(part).forEach((v, k) => params.set(k, v));
  }
  const error = params.get('error_description') ?? params.get('error');
  if (error) return { error: error.replace(/\+/g, ' ') };
  const access_token = params.get('access_token');
  const refresh_token = params.get('refresh_token');
  return access_token && refresh_token ? { access_token, refresh_token } : null;
}
