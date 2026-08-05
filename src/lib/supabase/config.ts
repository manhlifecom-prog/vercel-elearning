import { TVT_MEMBERSHIP_BASE_PATH } from "@/lib/app-origin";

// Use a portal-specific storage key so obsolete Supabase cookies from the old
// root-path deployment can never shadow the canonical /hoc session or PKCE
// verifier. Accounts and enrollments remain unchanged; only browser auth state
// is re-established once on the canonical onthi host.
export const TVT_SUPABASE_AUTH_COOKIE = "tvt-elearning-auth-v2";

export const TVT_SUPABASE_COOKIE_OPTIONS = {
  name: TVT_SUPABASE_AUTH_COOKIE,
  path: TVT_MEMBERSHIP_BASE_PATH,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
};
