import "server-only";

import type { AppUser, PublicCourse } from "./types";
import { TVT_FREE_GIFT_COURSE_ID } from "./app-origin";
import { createAdminSupabaseClient, isSupabaseConfigured } from "./supabase/server";

export const TVT_MEMBERSHIP_TENANT = "thay-vinh-toan";
export { TVT_FREE_GIFT_COURSE_ID };

function isSchemaPending(message: string) {
  return /access_model|catalog_visibility|tenant_key|entitlement_basis|payment_evidence_id/i.test(message);
}

export async function getPublicMembershipCatalog(): Promise<PublicCourse[]> {
  if (!isSupabaseConfigured()) return [];
  const admin = createAdminSupabaseClient();
  if (!admin) return [];

  const { data, error } = await admin
    .from("elearning_courses")
    .select("id,title,subtitle,description,cover_url,sort_order,access_model,sales_url")
    .eq("tenant_key", TVT_MEMBERSHIP_TENANT)
    .eq("status", "active")
    .eq("catalog_visibility", "public")
    .order("sort_order", { ascending: true });

  if (error) {
    if (isSchemaPending(error.message)) return [];
    throw error;
  }

  return (data || []).map((row) => ({
    id: String(row.id || ""),
    title: String(row.title || ""),
    subtitle: String(row.subtitle || ""),
    description: String(row.description || ""),
    coverUrl: String(row.cover_url || ""),
    sortOrder: Number(row.sort_order || 0),
    accessModel: row.access_model === "free_membership" ? "free_membership" : "paid_entitlement",
    salesUrl: String(row.sales_url || ""),
  }));
}

export async function ensureFreeMembershipAccess(user: AppUser) {
  if (!isSupabaseConfigured() || user.role !== "student") return { granted: 0, schemaReady: true };
  const admin = createAdminSupabaseClient();
  if (!admin) return { granted: 0, schemaReady: false };

  const { data: courses, error: courseError } = await admin
    .from("elearning_courses")
    .select("id")
    .eq("tenant_key", TVT_MEMBERSHIP_TENANT)
    .eq("status", "active")
    .eq("catalog_visibility", "public")
    .eq("access_model", "free_membership");

  if (courseError) {
    if (isSchemaPending(courseError.message)) return { granted: 0, schemaReady: false };
    throw courseError;
  }
  if (!courses?.length) return { granted: 0, schemaReady: true };

  const now = new Date().toISOString();
  const { error } = await admin.from("elearning_enrollments").upsert(
    courses.map((course) => ({
      tenant_key: TVT_MEMBERSHIP_TENANT,
      user_id: user.id,
      email: user.email.trim().toLowerCase(),
      course_id: String(course.id),
      status: "active",
      access_starts_at: now,
      access_expires_at: null,
      access_days: null,
      activation_source: "free_membership",
      entitlement_basis: "free_membership",
      payment_evidence_id: null,
      granted_by: "membership_signup",
      note: "Quyền học miễn phí theo membership Thầy Vinh Toán",
      last_synced_at: now,
      updated_at: now,
    })),
    { onConflict: "email,course_id" },
  );
  if (error) {
    if (isSchemaPending(error.message)) return { granted: 0, schemaReady: false };
    throw error;
  }
  return { granted: courses.length, schemaReady: true };
}
