export type RequestCookie = { name: string; value: string };

function decodeCookieValue(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function parsePreferredRequestCookies(cookieHeader: string | null): RequestCookie[] {
  if (!cookieHeader) return [];

  const cookies: RequestCookie[] = [];
  const seen = new Set<string>();
  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    const name = part.slice(0, separator).trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    cookies.push({
      name,
      value: decodeCookieValue(part.slice(separator + 1).trim()),
    });
  }
  return cookies;
}

// Browsers send same-name cookies from the longest matching path first. Parse
// the raw header so Next.js cannot collapse duplicates into the stale root
// value before we choose the current /hoc verifier.
export function createPreferredCookieJar(cookieHeader: string | null) {
  const cookieJar = new Map<string, string>();
  for (const { name, value } of parsePreferredRequestCookies(cookieHeader)) {
    cookieJar.set(name, value);
  }
  return cookieJar;
}
