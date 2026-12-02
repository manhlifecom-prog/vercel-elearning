import { unstable_noStore as noStore } from "next/cache";
import type { AppUser, StudentNotification, SupportRequest } from "./types";
import { createAdminSupabaseClient, isSupabaseConfigured } from "./supabase/server";
import { getCurrentUser } from "./auth";
import { TVT_MEMBERSHIP_TENANT } from "./membership";

const SUPPORT_ZALO = "03857172818";
export const supportZaloUrl = `https://zalo.me/${SUPPORT_ZALO}`;

function adminClient() {
  const client = createAdminSupabaseClient();
  if (!client) throw new Error("Thiếu cấu hình quản trị Supabase.");
  return client;
}

// Shared CRM policies require a CRM staff identity. Learning membership must
// not grant CRM staff access. Authorize the live learning session here and
// retain the explicit owner/tenant filters on every portal query instead.
async function ownPortalClient(user: AppUser) {
  const current = await getCurrentUser();
  if (!current || current.status !== 'active' || current.id !== user.id) {
    throw new Error('Bạn cần đăng nhập lại.');
  }
  return adminClient();
}

export async function getUnreadNotificationCount(user?: AppUser | null) {
  if (!user) return 0;
  noStore();
  // Local demo mode has no database; the header badge must not crash the page.
  if (!isSupabaseConfigured()) return 0;
  const client = await ownPortalClient(user);
  const { data, error } = await client
    .from("elearning_notifications")
    .select("id,elearning_notification_reads!left(user_id)")
    .eq("tenant_key", TVT_MEMBERSHIP_TENANT)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .or(`user_id.is.null,user_id.eq.${user.id}`)
    .eq("elearning_notification_reads.user_id", user.id)
    .limit(100);
  if (error) return 0;
  return (data || []).filter((row) => !Array.isArray(row.elearning_notification_reads) || row.elearning_notification_reads.length === 0).length;
}

export async function listNotifications(user: AppUser): Promise<StudentNotification[]> {
  noStore();
  const client = await ownPortalClient(user);
  const { data, error } = await client
    .from("elearning_notifications")
    .select("id,kind,title,body,href,published_at,elearning_notification_reads(user_id)")
    .eq("tenant_key", TVT_MEMBERSHIP_TENANT)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .or(`user_id.is.null,user_id.eq.${user.id}`)
    .order("published_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  return (data || []).map((row) => ({
    id: String(row.id), kind: String(row.kind), title: String(row.title), body: String(row.body || ""),
    href: String(row.href || ""), publishedAt: String(row.published_at || ""),
    read: Array.isArray(row.elearning_notification_reads) && row.elearning_notification_reads.some((item) => String(item.user_id) === user.id),
  }));
}

export async function markNotificationRead(user: AppUser, notificationId: string) {
  const client = await ownPortalClient(user);
  const { data: notification, error: lookupError } = await client
    .from('elearning_notifications').select('id')
    .eq('id', notificationId).eq('tenant_key', TVT_MEMBERSHIP_TENANT)
    .eq('status', 'published').lte('published_at', new Date().toISOString())
    .or(`user_id.is.null,user_id.eq.${user.id}`).maybeSingle();
  if (lookupError || !notification) throw new Error('Thông báo không khả dụng.');
  const { error } = await client.from("elearning_notification_reads").upsert({ notification_id: notificationId, user_id: user.id });
  if (error) throw error;
}

export async function updateOwnProfile(user: AppUser, input: { name: string; phone: string; currentGrade: number | null }) {
  const client = adminClient();
  const { error } = await client.from("elearning_profiles").update({
    full_name: input.name.trim().slice(0, 120), phone: input.phone.replace(/\s+/g, "").slice(0, 20),
    current_grade: input.currentGrade, updated_at: new Date().toISOString(),
  }).eq("id", user.id).eq("tenant_key", TVT_MEMBERSHIP_TENANT);
  if (error) throw error;
}

export async function createSupportRequest(user: AppUser, form: FormData) {
  const phone = String(form.get("phone") || "").replace(/\D/g, "");
  if (!/^0\d{9,10}$/.test(phone)) throw new Error("Số điện thoại chưa hợp lệ.");
  const client = await ownPortalClient(user);
  const { error } = await client.from("elearning_consultation_requests").insert({
    tenant_key: TVT_MEMBERSHIP_TENANT, user_id: user.id,
    full_name: String(form.get("fullName") || user.name).trim().slice(0, 120), phone,
    student_grade: String(form.get("studentGrade") || "").slice(0, 20),
    preferred_time: String(form.get("preferredTime") || "").slice(0, 120),
    note: String(form.get("note") || "").trim().slice(0, 1000), status: "new",
  });
  if (error) throw error;
}

export async function listOwnSupportRequests(user: AppUser): Promise<SupportRequest[]> {
  noStore();
  const client = await ownPortalClient(user);
  const { data, error } = await client.from("elearning_consultation_requests")
    .select("id,full_name,phone,student_grade,preferred_time,note,status,created_at")
    .eq("tenant_key", TVT_MEMBERSHIP_TENANT).eq("user_id", user.id)
    .order("created_at", { ascending: false }).limit(20);
  if (error) throw error;
  return (data || []).map((row) => ({ id: String(row.id), fullName: String(row.full_name), phone: String(row.phone),
    studentGrade: String(row.student_grade), preferredTime: String(row.preferred_time), note: String(row.note),
    status: String(row.status), createdAt: String(row.created_at) }));
}

export async function createNotification(input: { userId?: string | null; kind?: string; title: string; body?: string; href?: string; eventKey?: string; createdBy?: string; status?: string }) {
  const client = adminClient();
  const row = { tenant_key: TVT_MEMBERSHIP_TENANT, user_id: input.userId || null, kind: input.kind || "announcement",
    title: input.title.trim().slice(0, 160), body: String(input.body || "").trim().slice(0, 2000), href: String(input.href || "").slice(0, 500),
    event_key: input.eventKey || null, status: input.status || "published", published_at: input.status === "draft" ? null : new Date().toISOString(),
    created_by: input.createdBy || "system", updated_at: new Date().toISOString() };
  const query = input.eventKey ? client.from("elearning_notifications").upsert(row, { onConflict: "tenant_key,event_key", ignoreDuplicates: true }) : client.from("elearning_notifications").insert(row);
  const { error } = await query;
  if (error) throw error;
}

export async function createAutomaticNotificationForEmail(email: string, title: string, body: string, eventKey: string, href = "/courses") {
  const client = adminClient();
  const { data } = await client.from("elearning_profiles").select("id").eq("tenant_key", TVT_MEMBERSHIP_TENANT).ilike("email", email).maybeSingle();
  if (data?.id) await createNotification({ userId: String(data.id), kind: "account", title, body, eventKey, href });
}

export async function createCourseCompletionNotification(user: AppUser, courseId: string) {
  const client = adminClient();
  const [{ count: lessons }, { count: completed }, { data: course }] = await Promise.all([
    client.from("elearning_lessons").select("id", { count: "exact", head: true }).eq("course_id", courseId).eq("status", "active"),
    client.from("elearning_progress").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("course_id", courseId).eq("status", "completed"),
    client.from("elearning_courses").select("title").eq("id", courseId).maybeSingle(),
  ]);
  if (lessons && completed && completed >= lessons) await createNotification({ userId: user.id, kind: "achievement", title: "Con đã hoàn thành khóa học!", body: `Chúc mừng con đã hoàn thành ${course?.title || "khóa học"}.`, eventKey: `course-complete:${user.id}:${courseId}`, href: `/progress` });
}

export async function listAdminCommunications() {
  noStore();
  const client = adminClient();
  const [{ data: notifications }, { data: requests }] = await Promise.all([
    client.from("elearning_notifications").select("id,title,status,user_id,published_at").eq("tenant_key", TVT_MEMBERSHIP_TENANT).order("created_at", { ascending: false }).limit(50),
    client.from("elearning_consultation_requests").select("id,full_name,phone,student_grade,preferred_time,note,status,created_at").eq("tenant_key", TVT_MEMBERSHIP_TENANT).order("created_at", { ascending: false }).limit(50),
  ]);
  return { notifications: notifications || [], requests: requests || [] };
}

export async function updateSupportStatus(id: string, status: string) {
  const allowed = new Set(["new", "contacting", "resolved"]);
  if (!allowed.has(status)) throw new Error("Trạng thái không hợp lệ.");
  const { error } = await adminClient().from("elearning_consultation_requests").update({ status }).eq("id", id).eq("tenant_key", TVT_MEMBERSHIP_TENANT);
  if (error) throw error;
}

export async function updateNotificationStatus(id: string, status: string) {
  const allowed = new Set(["published", "archived"]);
  if (!allowed.has(status)) throw new Error("Trạng thái không hợp lệ.");
  const { error } = await adminClient().from("elearning_notifications").update({ status, published_at: status === "published" ? new Date().toISOString() : undefined, updated_at: new Date().toISOString() }).eq("id", id).eq("tenant_key", TVT_MEMBERSHIP_TENANT);
  if (error) throw error;
}
