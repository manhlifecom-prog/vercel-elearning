import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { TVT_MEMBERSHIP_BASE_PATH } from "@/lib/app-origin";
import { TVT_SUPABASE_AUTH_COOKIE, TVT_SUPABASE_COOKIE_OPTIONS } from "@/lib/supabase/config";
import { elearningDatabaseSchema } from "@/lib/supabase/project-binding";

export function isSupabaseConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export async function createServerSupabaseClient() {
  const cookieStore = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error("Supabase chưa được cấu hình.");
  }

  return createServerClient(url, anonKey, {
    db: { schema: elearningDatabaseSchema(url) },
    cookieOptions: TVT_SUPABASE_COOKIE_OPTIONS,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Components cannot always mutate cookies. Server Actions can.
        }
      },
    },
  });
}

export async function clearSupabaseAuthCookies() {
  const cookieStore = await cookies();
  const names = new Set(
    cookieStore
      .getAll()
      .map(({ name }) => name)
      .filter((name) => name.startsWith(TVT_SUPABASE_AUTH_COOKIE)),
  );
  for (const name of names) {
    cookieStore.set(name, "", {
      expires: new Date(0),
      httpOnly: true,
      maxAge: 0,
      path: TVT_MEMBERSHIP_BASE_PATH,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
  }
}

export function createAdminSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    return null;
  }

  return createClient(url, serviceKey, {
    db: { schema: elearningDatabaseSchema(url) },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
