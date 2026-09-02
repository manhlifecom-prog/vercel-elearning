import "server-only";

import { randomBytes, randomInt } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminSupabaseClient, isSupabaseConfigured } from "./supabase/server";
import type {
  MemberAccount,
  MemberProvisionInput,
  MemberProvisionResult,
  RowStatus,
} from "./types";
import { shouldIssueMemberPassword } from "./member-password-policy";
import { resolveMathCoachingVideo199kReadiness } from "./paid-product-readiness";
import { exactExistingPaidOrderEntitlement } from "./paid-product-contract";
import { courseGradesForSelections, selectedGradesFromCourses } from "./grade-entitlements";

export { courseGradesForSelections, selectedGradesFromCourses } from "./grade-entitlements";

type Actor = {
  source: "admin" | "crm_manual" | "crm_auto";
  id?: string;
};

type ProfileRow = {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  status: RowStatus;
  crm_student_id: string | null;
  phone: string | null;
  current_grade: number | null;
  account_source: string | null;
  approved_at: string | null;
};

type EnrollmentRow = {
  id: string;
  user_id: string | null;
  email: string;
  course_id: string;
  status: RowStatus;
  access_starts_at: string | null;
  access_expires_at: string | null;
  access_days: number | null;
};

const TVT_VIP_199K_COURSE_ID = "tvt-vip-3-zoom-replays-video-12m";
const TVT_VIP_199K_REQUIRED_LESSON_IDS = [
  "tvt-vip-replay-01",
  "tvt-vip-replay-02",
  "tvt-vip-replay-03",
  "tvt-vip-specialized-01",
] as const;

function adminClient() {
  const client = createAdminSupabaseClient();
  if (!client) throw new Error("Thiếu SUPABASE_SERVICE_ROLE_KEY cho quản lý thành viên.");
  return client;
}

function normalizeEmail(value: string) {
  return String(value || "").trim().toLowerCase();
}

function normalizeGrade(value: number) {
  const grade = Math.trunc(Number(value));
  if (!Number.isFinite(grade) || grade < 1 || grade > 12) {
    throw new Error("Khối lớp phải từ lớp 1 đến lớp 12.");
  }
  return grade;
}

function normalizeGrades(values?: number[], fallback?: number | null) {
  const candidates = values?.length ? values : [fallback];
  const grades = Array.from(new Set(candidates.map((value) => normalizeGrade(Number(value))))).sort((left, right) => left - right);
  if (!grades.length) throw new Error("Cần chọn ít nhất một khối lớp.");
  return grades;
}

function normalizeDuration(value?: number) {
  const days = Math.trunc(Number(value || 365));
  if (!Number.isFinite(days) || days < 1 || days > 2190) {
    throw new Error("Thời hạn khóa học phải từ 1 đến 2.190 ngày.");
  }
  return days;
}

function temporaryPassword() {
  return `TV${randomInt(1000, 9999)}@${randomBytes(4).toString("hex")}`;
}

function validDate(value?: string) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) throw new Error("Ngày bắt đầu quyền học không hợp lệ.");
  return date;
}

function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

function isGradeCourseId(courseId: string) {
  return /^course_grade_\d+(?:_|$)/i.test(courseId);
}

function courseMatchesGrade(courseId: string, grade: number) {
  const base = `course_grade_${grade}`;
  return courseId === base || courseId.startsWith(`${base}_`);
}

async function gradeCourses(client: SupabaseClient, selectedGrades: number[]) {
  const grades = courseGradesForSelections(selectedGrades);
  const { data, error } = await client
    .from("elearning_courses")
    .select("id,title,status,sort_order")
    .eq("tenant_key", "thay-vinh-toan")
    .eq("access_model", "paid_entitlement")
    .eq("status", "active")
    .order("sort_order", { ascending: true });
  if (error) throw error;

  const courses = (data || [])
    .map((row) => ({ id: String(row.id || ""), title: String(row.title || row.id || "") }))
    .filter((course) => grades.some((grade) => courseMatchesGrade(course.id, grade)));
  if (!courses.length) {
    throw new Error(`Chưa có khóa học phù hợp cho lớp ${grades.join(" và lớp ")}.`);
  }
  return courses;
}

async function paidMembershipCourses(
  client: SupabaseClient,
  product: "math_coaching_video_199k" | "webinar_vip_199k",
) {
  if (product === "math_coaching_video_199k") {
    const readiness = await resolveMathCoachingVideo199kReadiness(client);
    if (!readiness.ready) throw new Error(readiness.message);
    return {
      courses: readiness.courses,
      verification: {
        product,
        mappingVersion: readiness.mappingVersion,
        courseIds: readiness.courseIds,
        requiredLessonCount: readiness.requiredLessonCount,
        verifiedLessonCount: readiness.verifiedLessonCount,
        exactProductAssetsVerified: true as const,
      },
    };
  }

  const { data: course, error } = await client
    .from("elearning_courses")
    .select("id,title,status,sort_order")
    .eq("tenant_key", "thay-vinh-toan")
    .eq("access_model", "paid_entitlement")
    .eq("status", "active")
    .eq("id", TVT_VIP_199K_COURSE_ID)
    .maybeSingle();
  if (error) throw error;
  if (!course) {
    throw new Error("Gói VIP 199K chưa được mở bán hoặc chưa có khóa học đã xác minh.");
  }

  const { data: lessons, error: lessonError } = await client
    .from("elearning_lessons")
    .select("id,src,embed_url,status")
    .eq("course_id", TVT_VIP_199K_COURSE_ID)
    .eq("status", "active")
    .in("id", [...TVT_VIP_199K_REQUIRED_LESSON_IDS]);
  if (lessonError) throw lessonError;

  const usableLessonIds = new Set((lessons || [])
    .filter((lesson) => Boolean(String(lesson.src || "").trim() || String(lesson.embed_url || "").trim()))
    .map((lesson) => String(lesson.id || "")));
  const missingAssets = TVT_VIP_199K_REQUIRED_LESSON_IDS.filter((lessonId) => !usableLessonIds.has(lessonId));
  if (missingAssets.length) {
    throw new Error("Gói VIP 199K chưa đủ 3 replay và video chuyên sâu đã xác minh; chưa cấp quyền.");
  }

  return {
    courses: [{ id: String(course.id), title: String(course.title || course.id) }],
    verification: undefined,
  };
}

function accessState(profile: ProfileRow, enrollments: EnrollmentRow[]) {
  if (profile.status !== "active") return "suspended" as const;
  const active = enrollments.filter((row) => row.status === "active");
  if (!active.length) return "pending" as const;
  const expiryValues = active.map((row) => row.access_expires_at).filter(Boolean) as string[];
  if (!expiryValues.length) return "active" as const;
  const latest = Math.max(...expiryValues.map((value) => new Date(value).getTime()));
  const remainingDays = Math.ceil((latest - Date.now()) / 86_400_000);
  if (remainingDays <= 0) return "expired" as const;
  if (remainingDays <= 30) return "expiring" as const;
  return "active" as const;
}

function buildMember(
  profile: ProfileRow,
  enrollments: EnrollmentRow[],
  titleByCourse: Map<string, string>,
  session?: { expires_at?: string | null; last_seen_at?: string | null },
): MemberAccount {
  const relevant = enrollments.filter((row) => row.status === "active");
  const starts = relevant.map((row) => row.access_starts_at).filter(Boolean) as string[];
  const expiries = relevant.map((row) => row.access_expires_at).filter(Boolean) as string[];
  const accessStartsAt = starts.sort()[0] || "";
  const accessExpiresAt = expiries.sort().at(-1) || "";
  const remainingDays = accessExpiresAt
    ? Math.max(0, Math.ceil((new Date(accessExpiresAt).getTime() - Date.now()) / 86_400_000))
    : 0;
  return {
    userId: profile.id,
    email: profile.email,
    name: profile.full_name || profile.email,
    status: profile.status,
    crmStudentId: profile.crm_student_id || "",
    phone: profile.phone || "",
    currentGrade: profile.current_grade,
    grantedGrades: selectedGradesFromCourses(relevant.map((row) => row.course_id)),
    accountSource: profile.account_source || "manual",
    approvedAt: profile.approved_at || "",
    courseIds: relevant.map((row) => row.course_id),
    courseTitles: relevant.map((row) => titleByCourse.get(row.course_id) || row.course_id),
    accessStartsAt,
    accessExpiresAt,
    accessDays: Math.max(0, ...relevant.map((row) => Number(row.access_days || 0))),
    accessState: accessState(profile, enrollments),
    remainingDays,
    sessionActive: Boolean(session?.expires_at && new Date(session.expires_at).getTime() > Date.now()),
    lastSeenAt: String(session?.last_seen_at || ""),
  };
}

export async function listMemberAccounts(options?: {
  query?: string;
  crmStudentId?: string;
  email?: string;
  limit?: number;
}): Promise<MemberAccount[]> {
  if (!isSupabaseConfigured()) return [];
  const client = adminClient();
  let request = client
    .from("elearning_profiles")
    .select("id,email,full_name,role,status,crm_student_id,phone,current_grade,account_source,approved_at")
    .eq("tenant_key", "thay-vinh-toan")
    .eq("role", "student")
    .order("updated_at", { ascending: false })
    .limit(Math.min(Math.max(options?.limit || 100, 1), 500));

  const email = normalizeEmail(options?.email || "");
  const crmStudentId = String(options?.crmStudentId || "").trim();
  const query = String(options?.query || "").trim().replace(/[%_,]/g, "");
  if (email) request = request.eq("email", email);
  else if (crmStudentId) request = request.eq("crm_student_id", crmStudentId);
  else if (query) request = request.or(`email.ilike.%${query}%,full_name.ilike.%${query}%,crm_student_id.ilike.%${query}%`);

  const { data: profileRows, error: profileError } = await request;
  if (profileError) throw profileError;
  const profiles = (profileRows || []) as ProfileRow[];
  if (!profiles.length) return [];

  const userIds = profiles.map((profile) => profile.id);
  const [{ data: enrollmentRows, error: enrollmentError }, { data: sessionRows, error: sessionError }] = await Promise.all([
    client
      .from("elearning_enrollments")
      .select("id,user_id,email,course_id,status,access_starts_at,access_expires_at,access_days")
      .eq("tenant_key", "thay-vinh-toan")
      .in("user_id", userIds),
    client.from("elearning_active_sessions").select("user_id,expires_at,last_seen_at").in("user_id", userIds),
  ]);
  if (enrollmentError) throw enrollmentError;
  if (sessionError && !/elearning_active_sessions/i.test(sessionError.message)) throw sessionError;

  const enrollments = (enrollmentRows || []) as EnrollmentRow[];
  const courseIds = Array.from(new Set(enrollments.map((row) => row.course_id).filter(Boolean)));
  const titleByCourse = new Map<string, string>();
  if (courseIds.length) {
    const { data: courseRows, error: courseError } = await client
      .from("elearning_courses")
      .select("id,title")
      .eq("tenant_key", "thay-vinh-toan")
      .in("id", courseIds);
    if (courseError) throw courseError;
    (courseRows || []).forEach((row) => titleByCourse.set(String(row.id), String(row.title || row.id)));
  }
  const sessionByUser = new Map((sessionRows || []).map((row) => [String(row.user_id), row]));
  return profiles.map((profile) => buildMember(
    profile,
    enrollments.filter((row) => row.user_id === profile.id || normalizeEmail(row.email) === normalizeEmail(profile.email)),
    titleByCourse,
    sessionByUser.get(profile.id),
  ));
}

async function findOrCreateAuthUser(
  client: SupabaseClient,
  email: string,
  name: string,
  password: string,
) {
  const { data: profile } = await client
    .from("elearning_profiles")
    .select("id")
    .eq("tenant_key", "thay-vinh-toan")
    .eq("email", email)
    .maybeSingle();
  if (profile?.id) return { id: String(profile.id), created: false };

  const { data: usersPage, error: listError } = await client.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listError) throw listError;
  const existingAuth = usersPage.users.find((user) => normalizeEmail(user.email || "") === email);
  if (existingAuth) return { id: existingAuth.id, created: false };

  const { data, error } = await client.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name },
  });
  if (error) throw error;
  if (!data.user?.id) throw new Error("Không tạo được tài khoản đăng nhập.");
  return { id: data.user.id, created: true };
}

async function writeAccessEvent(
  client: SupabaseClient,
  params: { userId: string; email: string; action: string; actor: Actor; details?: Record<string, unknown> },
) {
  const { error } = await client.from("elearning_access_events").insert({
    user_id: params.userId,
    email: params.email,
    action: params.action,
    actor_source: params.actor.source,
    actor_id: params.actor.id || null,
    details: params.details || {},
  });
  if (error && !/elearning_access_events/i.test(error.message)) throw error;
}

export async function provisionMemberAccess(input: MemberProvisionInput, actor: Actor): Promise<MemberProvisionResult> {
  const email = normalizeEmail(input.email);
  const name = String(input.name || email).trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("Email học viên không hợp lệ.");
  if (!name) throw new Error("Cần tên học viên.");
  const durationDays = normalizeDuration(input.durationDays);
  const requestedStart = validDate(input.accessStartsAt);
  const source = input.activationSource || (actor.source === "admin" ? "manual" : actor.source);
  const paymentEvidenceId = String(input.paymentEvidenceId || "").trim();
  if (source === "crm_auto" && (!input.verifiedPayment || !/^[0-9a-f-]{36}$/i.test(paymentEvidenceId))) {
    throw new Error("Quyền học trả phí chưa có bằng chứng thanh toán được xác minh.");
  }
  const entitlementScope = input.entitlementScope === "paid_membership" ? "paid_membership" : "grade";
  const entitlementProduct = input.entitlementProduct === "webinar_vip_199k"
    ? "webinar_vip_199k"
    : "math_coaching_video_199k";
  if (entitlementScope === "paid_membership" && source !== "crm_auto") {
    throw new Error("Gói thành viên Video chỉ được cấp tự động từ thanh toán đã xác minh.");
  }
  const selectedGrades = entitlementScope === "paid_membership"
    ? []
    : normalizeGrades(input.grades, input.currentGrade);
  const currentGrade = selectedGrades[0] || null;
  const entitlementBasis = source === "crm_auto" ? "verified_payment" : "admin_manual";

  if (!isSupabaseConfigured()) {
    if (entitlementScope === "paid_membership") {
      throw new Error("Không thể cấp quyền Video khi kho học và assets chưa được xác minh.");
    }
    const password = input.password || temporaryPassword();
    return {
      ok: true,
      created: true,
      temporaryPassword: password,
      member: {
        userId: `demo_${Date.now()}`,
        email,
        name,
        status: "active",
        crmStudentId: input.crmStudentId || "",
        phone: input.phone || "",
        currentGrade,
        grantedGrades: selectedGrades,
        accountSource: source,
        approvedAt: new Date().toISOString(),
        courseIds: courseGradesForSelections(selectedGrades).map((grade) => `course_grade_${grade}`),
        courseTitles: courseGradesForSelections(selectedGrades).map((grade) => `Toán lớp ${grade}`),
        accessStartsAt: requestedStart.toISOString(),
        accessExpiresAt: addDays(requestedStart, durationDays).toISOString(),
        accessDays: durationDays,
        accessState: "active",
        remainingDays: durationDays,
        sessionActive: false,
        lastSeenAt: "",
      },
    };
  }

  const client = adminClient();
  const paidSelection = entitlementScope === "paid_membership"
    ? await paidMembershipCourses(client, entitlementProduct)
    : null;
  const courses = paidSelection?.courses || await gradeCourses(client, selectedGrades);
  const crmOrderId = String(input.crmOrderId || "").trim();
  if (crmOrderId) {
    const { data: processedOrders, error: processedOrderError } = await client
      .from("elearning_enrollments")
      .select("id,email,course_id,status,entitlement_basis,payment_evidence_id")
      .eq("crm_order_id", crmOrderId);
    if (processedOrderError) throw processedOrderError;
    if (processedOrders?.length) {
      if (entitlementScope === "paid_membership") {
        const expectedCourseIds = paidSelection?.verification?.courseIds || [];
        const exactExistingEntitlement = exactExistingPaidOrderEntitlement({
          rows: processedOrders,
          expectedCourseIds,
          paymentEvidenceId,
        });
        if (!exactExistingEntitlement || !paidSelection?.verification) {
          throw new Error("Entitlement cũ của đơn không khớp mapping exact/bằng chứng thanh toán hiện tại; cần audit, không tự ghi đè.");
        }
      }
      const processedEmail = String(processedOrders[0]?.email || email);
      const processedMember = (await listMemberAccounts({ email: processedEmail, limit: 1 }))[0];
      if (processedMember) {
        return {
          ok: true,
          created: false,
          member: processedMember,
          entitlementVerification: paidSelection?.verification,
        };
      }
    }
  }
  const existingMembers = await listMemberAccounts({ email, limit: 1 });
  const existingMember = existingMembers[0];
  const shouldIssuePassword = shouldIssueMemberPassword({
    existingMember: Boolean(existingMember),
    issuePassword: input.issuePassword,
    source,
  });
  const issuedPassword = shouldIssuePassword ? String(input.password || temporaryPassword()) : "";
  if (issuedPassword && issuedPassword.length < 8) throw new Error("Mật khẩu cần ít nhất 8 ký tự.");

  const authResult = await findOrCreateAuthUser(client, email, name, issuedPassword || temporaryPassword());
  if (!authResult.created && issuedPassword) {
    const { error } = await client.auth.admin.updateUserById(authResult.id, {
      password: issuedPassword,
      user_metadata: { name },
    });
    if (error) throw error;
  }

  const nowIso = new Date().toISOString();
  const { error: profileError } = await client.from("elearning_profiles").upsert({
    id: authResult.id,
    tenant_key: "thay-vinh-toan",
    email,
    full_name: name,
    role: "student",
    status: "active",
    crm_student_id: String(input.crmStudentId || "").trim() || null,
    phone: String(input.phone || "").trim() || null,
    current_grade: currentGrade,
    account_source: source,
    approved_at: nowIso,
    approved_by: actor.id || actor.source,
    updated_at: nowIso,
  });
  if (profileError) throw profileError;

  const { data: oldEnrollmentRows, error: oldEnrollmentError } = await client
    .from("elearning_enrollments")
    .select("id,user_id,email,course_id,status,access_starts_at,access_expires_at,access_days")
    .or(`user_id.eq.${authResult.id},email.eq.${email}`);
  if (oldEnrollmentError) throw oldEnrollmentError;
  const oldEnrollments = (oldEnrollmentRows || []) as EnrollmentRow[];

  let accessStartsAt = requestedStart;
  let accessExpiresAt = addDays(requestedStart, durationDays);
  if (input.extendExisting) {
    const starts = oldEnrollments.map((row) => row.access_starts_at).filter(Boolean).map((value) => new Date(String(value)));
    const expiries = oldEnrollments.map((row) => row.access_expires_at).filter(Boolean).map((value) => new Date(String(value)));
    if (starts.length) accessStartsAt = new Date(Math.min(requestedStart.getTime(), ...starts.map((date) => date.getTime())));
    const base = Math.max(requestedStart.getTime(), Date.now(), ...expiries.map((date) => date.getTime()));
    accessExpiresAt = addDays(new Date(base), durationDays);
  }

  const selectedCourseIds = new Set(courses.map((course) => course.id));
  const obsoleteIds = oldEnrollments
    .filter((row) => isGradeCourseId(row.course_id) && !selectedCourseIds.has(row.course_id) && row.status === "active")
    .map((row) => row.id);
  if (obsoleteIds.length) {
    const { error } = await client
      .from("elearning_enrollments")
      .update({ status: "archived", updated_at: nowIso, last_synced_at: nowIso })
      .in("id", obsoleteIds);
    if (error) throw error;
  }

  const enrollmentPayload = courses.map((course) => ({
    tenant_key: "thay-vinh-toan",
    user_id: authResult.id,
    email,
    course_id: course.id,
    status: "active",
    access_starts_at: accessStartsAt.toISOString(),
    access_expires_at: accessExpiresAt.toISOString(),
    access_days: durationDays,
    activation_source: source,
    entitlement_basis: entitlementBasis,
    payment_evidence_id: source === "crm_auto" ? paymentEvidenceId : null,
    crm_order_id: String(input.crmOrderId || "").trim() || null,
    granted_by: actor.id || actor.source,
    note: String(input.note || "").trim(),
    last_synced_at: nowIso,
    updated_at: nowIso,
  }));
  const { error: enrollmentError } = await client
    .from("elearning_enrollments")
    .upsert(enrollmentPayload, { onConflict: "email,course_id" });
  if (enrollmentError) throw enrollmentError;

  if (issuedPassword && !authResult.created) {
    await client.from("elearning_active_sessions").delete().eq("user_id", authResult.id);
  }
  await writeAccessEvent(client, {
    userId: authResult.id,
    email,
    action: input.extendExisting ? "renew_access" : "activate_access",
    actor,
    details: {
      currentGrade,
      selectedGrades,
      entitlementScope,
      durationDays,
      courseIds: courses.map((course) => course.id),
      accessStartsAt: accessStartsAt.toISOString(),
      accessExpiresAt: accessExpiresAt.toISOString(),
      crmStudentId: input.crmStudentId || null,
      crmOrderId: input.crmOrderId || null,
      entitlementBasis,
      paymentEvidenceId: source === "crm_auto" ? paymentEvidenceId : null,
      entitlementProduct: entitlementScope === "paid_membership" ? entitlementProduct : null,
      mappingVersion: paidSelection?.verification?.mappingVersion || null,
      exactProductAssetsVerified: paidSelection?.verification?.exactProductAssetsVerified || false,
    },
  });

  const member = (await listMemberAccounts({ email, limit: 1 }))[0];
  if (!member) throw new Error("Đã cấp quyền nhưng chưa đọc lại được tài khoản.");
  return {
    ok: true,
    created: authResult.created,
    temporaryPassword: issuedPassword || undefined,
    member,
    entitlementVerification: paidSelection?.verification,
  };
}

export async function manageMemberAccount(
  input: { email: string; action: "reset_password" | "suspend" | "activate" | "renew" | "update_access"; durationDays?: number; password?: string; currentGrade?: number; grades?: number[]; accessStartsAt?: string },
  actor: Actor,
) {
  const email = normalizeEmail(input.email);
  const member = (await listMemberAccounts({ email, limit: 1 }))[0];
  if (!member) throw new Error("Không tìm thấy tài khoản học viên.");
  const client = adminClient();
  const nowIso = new Date().toISOString();

  if (input.action === "update_access") {
    const selectedGrades = normalizeGrades(input.grades, input.currentGrade);
    const currentGrade = selectedGrades[0];
    const courses = await gradeCourses(client, selectedGrades);
    const { data: oldEnrollmentRows, error: oldEnrollmentError } = await client
      .from("elearning_enrollments")
      .select("id,user_id,email,course_id,status,access_starts_at,access_expires_at,access_days")
      .or(`user_id.eq.${member.userId},email.eq.${email}`);
    if (oldEnrollmentError) throw oldEnrollmentError;
    const oldEnrollments = (oldEnrollmentRows || []) as EnrollmentRow[];
    const selectedCourseIds = new Set(courses.map((course) => course.id));
    const obsoleteIds = oldEnrollments
      .filter((row) => isGradeCourseId(row.course_id) && !selectedCourseIds.has(row.course_id) && row.status === "active")
      .map((row) => row.id);
    if (obsoleteIds.length) {
      const { error } = await client
        .from("elearning_enrollments")
        .update({ status: "archived", updated_at: nowIso, last_synced_at: nowIso })
        .in("id", obsoleteIds);
      if (error) throw error;
    }

    const accessStartsAt = input.accessStartsAt ? validDate(input.accessStartsAt).toISOString() : member.accessStartsAt || nowIso;
    const accessDays = member.accessDays || 365;
    const accessExpiresAt = addDays(new Date(accessStartsAt), accessDays).toISOString();
    const { error: enrollmentError } = await client
      .from("elearning_enrollments")
      .upsert(courses.map((course) => ({
        tenant_key: "thay-vinh-toan",
        user_id: member.userId,
        email,
        course_id: course.id,
        status: "active",
        access_starts_at: accessStartsAt,
        access_expires_at: accessExpiresAt,
        access_days: accessDays,
        activation_source: actor.source === "admin" ? "manual" : actor.source,
        entitlement_basis: "admin_manual",
        payment_evidence_id: null,
        granted_by: actor.id || actor.source,
        note: "Điều chỉnh quyền khối lớp",
        last_synced_at: nowIso,
        updated_at: nowIso,
      })), { onConflict: "email,course_id" });
    if (enrollmentError) throw enrollmentError;

    const { error: profileError } = await client
      .from("elearning_profiles")
      .update({ current_grade: currentGrade, updated_at: nowIso })
      .eq("id", member.userId);
    if (profileError) throw profileError;
    await writeAccessEvent(client, {
      userId: member.userId,
      email,
      action: "update_access",
      actor,
      details: {
        previousGrade: member.currentGrade,
        previousSelectedGrades: member.grantedGrades,
        selectedGrades,
        currentGrade,
        courseIds: courses.map((course) => course.id),
        accessStartsAt,
        accessExpiresAt,
        accessDays,
      },
    });
    const refreshed = (await listMemberAccounts({ email, limit: 1 }))[0];
    if (!refreshed) throw new Error("Đã sửa quyền nhưng chưa đọc lại được tài khoản.");
    return { ok: true as const, member: refreshed };
  }

  if (input.action === "renew") {
    if (!member.currentGrade) throw new Error("Tài khoản chưa có khối lớp để gia hạn.");
    return provisionMemberAccess({
      email: member.email,
      name: member.name,
      currentGrade: member.currentGrade,
      durationDays: input.durationDays || 365,
      crmStudentId: member.crmStudentId,
      phone: member.phone,
      activationSource: actor.source === "admin" ? "manual" : actor.source,
      extendExisting: true,
      note: "Gia hạn quyền học",
    }, actor);
  }

  if (input.action === "reset_password") {
    const password = String(input.password || temporaryPassword());
    if (password.length < 8) throw new Error("Mật khẩu cần ít nhất 8 ký tự.");
    const { error } = await client.auth.admin.updateUserById(member.userId, { password });
    if (error) throw error;
    await client.from("elearning_active_sessions").delete().eq("user_id", member.userId);
    await writeAccessEvent(client, { userId: member.userId, email, action: "reset_password", actor });
    return { ok: true as const, temporaryPassword: password, member: { ...member, sessionActive: false } };
  }

  const status = input.action === "suspend" ? "inactive" : "active";
  const { error: profileError } = await client
    .from("elearning_profiles")
    .update({ status, updated_at: nowIso })
    .eq("id", member.userId);
  if (profileError) throw profileError;
  await client.from("elearning_active_sessions").delete().eq("user_id", member.userId);
  await writeAccessEvent(client, { userId: member.userId, email, action: input.action, actor });
  const refreshed = (await listMemberAccounts({ email, limit: 1 }))[0];
  return { ok: true as const, member: refreshed || member };
}
