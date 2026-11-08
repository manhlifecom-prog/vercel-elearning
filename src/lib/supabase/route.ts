import { createServerClient } from "@supabase/ssr";
import type { NextRequest, NextResponse } from "next/server";
import { TVT_MEMBERSHIP_BASE_PATH } from "@/lib/app-origin";
import { createPreferredCookieJar } from "@/lib/supabase/cookie-precedence";
import { TVT_SUPABASE_AUTH_COOKIE, TVT_SUPABASE_COOKIE_OPTIONS } from "@/lib/supabase/config";
import { appendResponseCookie } from "@/lib/supabase/response-cookie";
import { elearningDatabaseSchema } from "@/lib/supabase/project-binding";

type RouteCookieOptions = {
  domain?: string;
  expires?: Date;
  httpOnly?: boolean;
  maxAge?: number;
  partitioned?: boolean;
  path?: string;
  priority?: "low" | "medium" | "high";
  sameSite?: boolean | "lax" | "strict" | "none";
  secure?: boolean;
};

type PendingCookie = {
  name: string;
  value: string;
  options: RouteCookieOptions;
};

const AUTH_NO_STORE_HEADERS = {
  "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0",
  Expires: "0",
  Pragma: "no-cache",
};

function cookieKey(cookie: PendingCookie) {
  return `${cookie.name}\u0000${cookie.options.domain || ""}\u0000${cookie.options.path || ""}`;
}

export function createRouteSupabaseClient(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) throw new Error("Supabase chưa được cấu hình.");

  const cookieJar = createPreferredCookieJar(request.headers.get("cookie"));
  const pendingCookies = new Map<string, PendingCookie>();
  const pendingHeaders = new Map<string, string>();

  function stageCookies(
    cookiesToSet: Array<{ name: string; value: string; options: RouteCookieOptions }>,
    headers: Record<string, string> = {},
  ) {
    for (const cookie of cookiesToSet) {
      if (cookie.value) cookieJar.set(cookie.name, cookie.value);
      else cookieJar.delete(cookie.name);
      pendingCookies.set(cookieKey(cookie), cookie);
    }
    for (const [name, value] of Object.entries(headers)) pendingHeaders.set(name, value);
  }

  const client = createServerClient(url, anonKey, {
    db: { schema: elearningDatabaseSchema(url) },
    cookieOptions: TVT_SUPABASE_COOKIE_OPTIONS,
    cookies: {
      getAll() {
        return Array.from(cookieJar, ([name, value]) => ({ name, value }));
      },
      setAll(cookiesToSet, headers) {
        stageCookies(cookiesToSet, headers);
      },
    },
  });

  function clearAuthCookies() {
    const expires = new Date(0);
    stageCookies(
      Array.from(cookieJar.keys())
        .filter((name) => name.startsWith(TVT_SUPABASE_AUTH_COOKIE))
        .flatMap((name) => [
          {
            name,
            value: "",
            options: {
              expires,
              httpOnly: true,
              maxAge: 0,
              path: TVT_MEMBERSHIP_BASE_PATH,
              sameSite: "lax" as const,
              secure: process.env.NODE_ENV === "production",
            },
          },
          {
            name,
            value: "",
            options: {
              expires,
              httpOnly: true,
              maxAge: 0,
              path: "/",
              sameSite: "lax" as const,
              secure: process.env.NODE_ENV === "production",
            },
          },
        ]),
      AUTH_NO_STORE_HEADERS,
    );
  }

  function apply(response: NextResponse) {
    for (const { name, value, options } of pendingCookies.values()) {
      // NextResponse.cookies is keyed only by cookie name, so setting the same
      // name for both / and /hoc silently drops one Set-Cookie header. Append
      // serialized headers directly to preserve both scopes during PKCE reset.
      appendResponseCookie(response.headers, { name, value, options });
    }
    for (const [name, value] of pendingHeaders) response.headers.set(name, value);
    for (const [name, value] of Object.entries(AUTH_NO_STORE_HEADERS)) response.headers.set(name, value);
    return response;
  }

  return { apply, clearAuthCookies, client };
}
