export type RequestCookie = {
  name: string;
  value: string;
};

// Browsers send same-name cookies from the longest matching path first. Keep
// that first value so a stale root-path PKCE cookie cannot shadow the current
// /hoc verifier during the OAuth callback.
export function createPreferredCookieJar(cookies: RequestCookie[]) {
  const cookieJar = new Map<string, string>();
  for (const { name, value } of cookies) {
    if (!cookieJar.has(name)) cookieJar.set(name, value);
  }
  return cookieJar;
}
