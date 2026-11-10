import { cache } from "react";
import { cookies } from "next/headers";
import { after } from "next/server";
import type { AppUser } from "./types";
import { findDemoUserById } from "./demo-data";
import { clearSupabaseAuthCookies, createAdminSupabaseClient, createServerSupabaseClient, isSupabaseConfigured } from "./supabase/server";
import { TVT_MEMBERSHIP_TENANT } from "./membership";
import { TVT_MEMBERSHIP_BASE_PATH } from "./app-origin";
import { deriveExclusiveSessionId } from "./session-id";
type AuthClient = Pick<Awaited<ReturnType<typeof createServerSupabaseClient>>, "auth">;

export const DEMO_SESSION_COOKIE = "tv_demo_user";
export const EXCLUSIVE_SESSION_COOKIE = "tv_elearning_active_session";

type SessionCookieWriter = {
  set(name: string, value: string, options: {
    expires?: Date;
    httpOnly?: boolean;
    maxAge?: number;
    path?: string;
    priority?: "low" | "medium" | "high";
    sameSite?: "lax" | "strict" | "none";
    secure?: boolean;
  }): unknown;
};

function expireCookie(cookieStore: SessionCookieWriter, name: string, path: string) {
  cookieStore.set(name, "", {
    expires: new Date(0),
    httpOnly: true,
    maxAge: 0,
    path,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
}

function clearMembershipCookie(cookieStore: SessionCookieWriter, name: string) {
  expireCookie(cookieStore, name, TVT_MEMBERSHIP_BASE_PATH);
  expireCookie(cookieStore, name, "/");
}

type VerifiedIdentity = {
  id: string;
  email: string;
  name: string;
};

export class AuthProfileConflictError extends Error {
  constructor() {
    super("The verified identity conflicts with an existing learning profile.");
    this.name = "AuthProfileConflictError";
  }
}

type ActiveSessionRow = {
  user_id: string;
  session_id: string;
  expires_at: string;
  last_seen_at: string | null;
};

export type ExclusiveSessionLease = {
  status: "active" | "displaced" | "signed_out" | "unavailable";
  leaseFingerprint: string;
};

export type MembershipAccess = {
  user: AppUser | null;
  denialReason: "auth_required" | "concurrent";
};

type ProfileRow = {
  id: string;
  email: string;
  full_name: string | null;
  role: "admin" | "manager" | "student";
  status: "active" | "inactive" | "archived" | "draft";
  crm_student_id?: string | null;
  phone?: string | null;
  current_grade?: number | null;
  account_source?: string | null;
  approved_at?: string | null;
  tenant_key?: string | null;
};

function mapProfile(row: ProfileRow, fallbackEmail?: string): AppUser {
  return {
    id: row.id,
    email: row.email || fallbackEmail || "",
    name: row.full_name || row.email || fallbackEmail || "Học viên",
    role: row.role === "admin" ? "admin" : row.role === "manager" ? "manager" : "student",
    status: row.status || "active",
    crmStudentId: row.crm_student_id || "",
    phone: row.phone || "",
    currentGrade: row.current_grade ?? null,
    accountSource: row.account_source || "manual",
    approvedAt: row.approved_at || "",
  };
}

async function verifiedIdentityFromClient(supabase: AuthClient): Promise<VerifiedIdentity | null> {
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) return null;
  const claims = data.claims as Record<string, unknown>;
  const id = String(claims.sub || "");
  const email = String(claims.email || "").trim().toLowerCase();
  const metadata = claims.user_metadata && typeof claims.user_metadata === "object"
    ? claims.user_metadata as Record<string, unknown>
    : {};
  if (!id || !email) return null;
  return { id, email, name: String(metadata.name || email) };
}

const getVerifiedIdentity = cache(async (): Promise<VerifiedIdentity | null> => {
  if (!isSupabaseConfigured()) return null;
  return verifiedIdentityFromClient(await createServerSupabaseClient());
});

async function loadExclusiveSession(sessionId: string) {
  if (!sessionId) return { data: null as ActiveSessionRow | null, error: null };
  const admin = createAdminSupabaseClient();
  if (!admin) return { data: null as ActiveSessionRow | null, error: new Error("Thiếu cấu hình phiên đăng nhập học viên.") };
  return admin
    .from("elearning_active_sessions")
    .select("user_id,session_id,expires_at,last_seen_at")
    .eq("session_id", sessionId)
    .maybeSingle<ActiveSessionRow>();
}

async function resolveProfileFromExclusiveSession(
  sessionId: string,
  result: Awaited<ReturnType<typeof loadExclusiveSession>>,
) {
  if (!sessionId || result.error || !result.data) return null;
  const row = result.data;
  if (String(row.session_id) !== sessionId || new Date(String(row.expires_at)).getTime() <= Date.now()) return null;

  const admin = createAdminSupabaseClient();
  if (!admin) return null;
  const { data: profile } = await admin
    .from("elearning_profiles")
    .select("id,email,full_name,role,status,crm_student_id,phone,current_grade,account_source,approved_at,tenant_key")
    .eq("id", String(row.user_id))
    .eq("tenant_key", TVT_MEMBERSHIP_TENANT)
    .maybeSingle<ProfileRow>();
  if (!profile) return null;
  const mapped = mapProfile(profile);
  return mapped.role === "student" && mapped.status === "active" ? mapped : null;
}

export const getCurrentUser = cache(async (): Promise<AppUser | null> => {
  const cookieStore = await cookies();

  if (!isSupabaseConfigured()) {
    const demoId = cookieStore.get(DEMO_SESSION_COOKIE)?.value || "";
    const user = findDemoUserById(demoId);
    return user && user.status === "active" ? user : null;
  }

  const sessionId = cookieStore.get(EXCLUSIVE_SESSION_COOKIE)?.value || "";
  const [mapped, activeSessionResult] = await Promise.all([
    getAuthenticatedProfile(),
    loadExclusiveSession(sessionId),
  ]);
  if (mapped && mapped.status === "active") {
    if (mapped.role === "student" && !validateExclusiveStudentSession(mapped.id, sessionId, activeSessionResult)) return null;
    return mapped;
  }

  // The public site reaches this app through a same-origin Vercel rewrite.
  // Some browsers can retain the small opaque learning-session cookie while
  // dropping a chunked Supabase cookie during that handoff. The session is a
  // random, HttpOnly, Secure bearer token backed by a single live database row,
  // so it can safely restore the existing active student profile without
  // creating a user, profile, entitlement, or second learning session.
  const recovered = await resolveProfileFromExclusiveSession(sessionId, activeSessionResult);
  if (!recovered || !validateExclusiveStudentSession(recovered.id, sessionId, activeSessionResult)) return null;
  return recovered;
});

export const getMembershipAccess = cache(async (): Promise<MembershipAccess> => {
  const user = await getCurrentUser();
  if (user) return { user, denialReason: "auth_required" };
  if (!isSupabaseConfigured()) return { user: null, denialReason: "auth_required" };

  const cookieStore = await cookies();
  const sessionId = cookieStore.get(EXCLUSIVE_SESSION_COOKIE)?.value || "";
  if (!sessionId) return { user: null, denialReason: "auth_required" };

  const result = await loadExclusiveSession(sessionId);
  if (result.error) return { user: null, denialReason: "auth_required" };

  // A missing row for an opaque session cookie means the single active row
  // was replaced (normally by a login on another device). An expired row is a
  // normal sign-in timeout and should keep the generic login message.
  if (!result.data) return { user: null, denialReason: "concurrent" };
  return { user: null, denialReason: "auth_required" };
});

async function resolveAuthenticatedProfile(identity: VerifiedIdentity | null): Promise<AppUser | null> {
  if (!identity) return null;
  const admin = createAdminSupabaseClient();
  const client = admin || await createServerSupabaseClient();
  const { data: profile } = await client
    .from("elearning_profiles")
    .select("id,email,full_name,role,status,crm_student_id,phone,current_grade,account_source,approved_at,tenant_key")
    .eq("id", identity.id)
    .eq("tenant_key", TVT_MEMBERSHIP_TENANT)
    .maybeSingle<ProfileRow>();

  if (profile) {
    const mapped = mapProfile(profile, identity.email);
    return mapped.status === "active" ? mapped : null;
  }

  if (admin) {
    const { data: emailProfile } = await admin
      .from("elearning_profiles")
      .select("id")
      .eq("tenant_key", TVT_MEMBERSHIP_TENANT)
      .ilike("email", identity.email)
      .maybeSingle<{ id: string }>();
    if (emailProfile && emailProfile.id !== identity.id) {
      throw new AuthProfileConflictError();
    }

    const { data: created, error: createError } = await admin
      .from("elearning_profiles")
      .insert({
        id: identity.id,
        tenant_key: TVT_MEMBERSHIP_TENANT,
        email: identity.email,
        full_name: identity.name,
        role: "student",
        status: "active",
      })
      .select("id,email,full_name,role,status,crm_student_id,phone,current_grade,account_source,approved_at,tenant_key")
      .single<ProfileRow>();

    if (created) return mapProfile(created, identity.email);

    // OAuth/email confirmation callbacks may arrive twice. A concurrent insert
    // must resolve to the already-created profile instead of rejecting a valid
    // identity or overwriting status/entitlement metadata with an upsert.
    if (createError?.code === "23505") {
      const { data: concurrentProfile } = await admin
        .from("elearning_profiles")
        .select("id,email,full_name,role,status,crm_student_id,phone,current_grade,account_source,approved_at,tenant_key")
        .eq("id", identity.id)
        .eq("tenant_key", TVT_MEMBERSHIP_TENANT)
        .maybeSingle<ProfileRow>();
      if (concurrentProfile) {
        const mapped = mapProfile(concurrentProfile, identity.email);
        return mapped.status === "active" ? mapped : null;
      }
      throw new AuthProfileConflictError();
    }
  }

  return null;
}

export const getAuthenticatedProfile = cache(async (): Promise<AppUser | null> => {
  if (!isSupabaseConfigured()) return null;
  return resolveAuthenticatedProfile(await getVerifiedIdentity());
});

export async function getAuthenticatedProfileFromClient(supabase: AuthClient) {
  return resolveAuthenticatedProfile(await verifiedIdentityFromClient(supabase));
}

export async function registerExclusiveStudentSession(
  user: AppUser,
  requestedSessionId = "",
  cookieWriter?: SessionCookieWriter,
) {
  if (!isSupabaseConfigured() || user.role !== "student") return;
  const admin = createAdminSupabaseClient();
  if (!admin) throw new Error("Thiếu cấu hình phiên đăng nhập học viên.");
  const sessionId = await deriveExclusiveSessionId(user.id, requestedSessionId);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  const { error } = await admin.from("elearning_active_sessions").upsert(
    {
      user_id: user.id,
      session_id: sessionId,
      expires_at: expiresAt.toISOString(),
      last_seen_at: now.toISOString(),
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (error) throw error;
  const cookieStore = cookieWriter || await cookies();
  expireCookie(cookieStore, EXCLUSIVE_SESSION_COOKIE, "/");
  cookieStore.set(EXCLUSIVE_SESSION_COOKIE, sessionId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: TVT_MEMBERSHIP_BASE_PATH,
    expires: expiresAt,
    priority: "high",
  });
}

function validateExclusiveStudentSession(
  userId: string,
  sessionId: string,
  result: Awaited<ReturnType<typeof loadExclusiveSession>>,
) {
  if (!sessionId) return false;
  const { data, error } = result;
  if (error) return false;
  if (!data || String(data.user_id) !== userId || String(data.session_id) !== sessionId || new Date(String(data.expires_at)).getTime() <= Date.now()) {
    return false;
  }
  const lastSeenAt = new Date(String(data.last_seen_at || 0)).getTime();
  if (!Number.isFinite(lastSeenAt) || Date.now() - lastSeenAt > 55_000) {
    const touchedAt = new Date().toISOString();
    after(async () => {
      const admin = createAdminSupabaseClient();
      if (!admin) return;
      await admin
        .from("elearning_active_sessions")
        .update({ last_seen_at: touchedAt, updated_at: touchedAt })
        .eq("user_id", userId)
        .eq("session_id", sessionId);
    });
  }
  return true;
}

async function leaseFingerprint(sessionId: string) {
  if (!sessionId) return "";
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`tvt-elearning-lease-v1:${sessionId}`),
  );
  return Array.from(new Uint8Array(digest).slice(0, 12), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function heartbeatExclusiveSession(): Promise<ExclusiveSessionLease> {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(EXCLUSIVE_SESSION_COOKIE)?.value || "";
  const fingerprint = await leaseFingerprint(sessionId);
  // Prefer the verified Supabase identity here so a stale opaque lease can be
  // identified as displaced instead of being flattened into signed_out.
  const user = await getAuthenticatedProfile() || await getCurrentUser();
  if (!user || user.status !== "active") {
    return { status: "signed_out", leaseFingerprint: fingerprint };
  }
  if (user.role !== "student") {
    return { status: "active", leaseFingerprint: fingerprint };
  }
  if (!sessionId) {
    return { status: "displaced", leaseFingerprint: "" };
  }

  const result = await loadExclusiveSession(sessionId);
  if (result.error) {
    return { status: "unavailable", leaseFingerprint: fingerprint };
  }
  if (!validateExclusiveStudentSession(user.id, sessionId, result)) {
    return { status: "displaced", leaseFingerprint: fingerprint };
  }
  return { status: "active", leaseFingerprint: fingerprint };
}

export async function clearDisplacedExclusiveSession(expectedLeaseFingerprint: string) {
  const cookieStore = await cookies();
  const currentSessionId = cookieStore.get(EXCLUSIVE_SESSION_COOKIE)?.value || "";
  const currentFingerprint = await leaseFingerprint(currentSessionId);

  // Another tab may have completed a newer login between the lease check and
  // this mutation. Never clear a cookie unless it is the exact lease checked.
  if (!expectedLeaseFingerprint || currentFingerprint !== expectedLeaseFingerprint) {
    return false;
  }
  clearMembershipCookie(cookieStore, EXCLUSIVE_SESSION_COOKIE);
  clearMembershipCookie(cookieStore, DEMO_SESSION_COOKIE);
  return true;
}

export async function removeOwnExclusiveSession(userId?: string) {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(EXCLUSIVE_SESSION_COOKIE)?.value || "";
  if (userId && sessionId) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      await admin
        .from("elearning_active_sessions")
        .delete()
        .eq("user_id", userId)
        .eq("session_id", sessionId);
    }
  }
  clearMembershipCookie(cookieStore, EXCLUSIVE_SESSION_COOKIE);
}

export async function clearLocalSession() {
  const cookieStore = await cookies();
  clearMembershipCookie(cookieStore, EXCLUSIVE_SESSION_COOKIE);
  clearMembershipCookie(cookieStore, DEMO_SESSION_COOKIE);
  if (isSupabaseConfigured()) {
    const supabase = await createServerSupabaseClient();
    await supabase.auth.signOut({ scope: "local" });
    await clearSupabaseAuthCookies();
  }
}

export function requireAdmin(user: AppUser | null) {
  if (!user || user.role !== "admin") {
    throw new Error("Bạn không có quyền quản trị.");
  }
}
