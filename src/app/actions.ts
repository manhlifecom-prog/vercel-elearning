"use server";

import { assertLearningManager } from "@/lib/learning-management-policy";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import {
  clearDisplacedExclusiveSession,
  getAuthenticatedProfile,
  getCurrentUser,
  heartbeatExclusiveSession,
  registerExclusiveStudentSession,
  removeOwnExclusiveSession,
} from "@/lib/auth";
import {
  adminBulkAddLessons,
  adminListCourseVideos,
  adminListEnrollments,
  adminListUsers,
  adminSaveCourse,
  adminSaveEnrollment,
  adminSaveLesson,
  adminSaveSection,
  adminSaveUser,
  completeVideoUpload,
  createVideoUploadTicket,
  getVideoDownloadUrl,
  refreshVideoAssetStatus,
  saveProgress,
  updateLessonInline,
} from "@/lib/data";
import { clearSupabaseAuthCookies, createServerSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { listMemberAccounts, manageMemberAccount, provisionMemberAccess } from "@/lib/members";
import { ensureFreeMembershipAccess } from "@/lib/membership";
import { freeGiftLearningUrl, membershipUrl, publicAccountUrl } from "@/lib/app-origin";
import {
  createAutomaticNotificationForEmail,
  createCourseCompletionNotification,
  createNotification,
  createSupportRequest,
  markNotificationRead,
  updateNotificationStatus,
  updateOwnProfile,
  updateSupportStatus,
} from "@/lib/portal";
import type { LessonInlineInput, LessonInput, MemberProvisionInput, VideoUploadMeta } from "@/lib/types";

export type ActionState = {
  ok: boolean;
  message?: string;
  redirectTo?: string;
};

export async function loginAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");

  if (!email || !password) {
    return { ok: false, message: "Nhập email và mật khẩu." };
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, message: "Hệ thống đăng nhập đang được bảo trì. Vui lòng thử lại sau." };
  }

  await clearSupabaseAuthCookies();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { ok: false, message: "Email hoặc mật khẩu không đúng." };
  }

  const user = await getAuthenticatedProfile();
  if (!user) {
    await supabase.auth.signOut({ scope: "local" });
    return { ok: false, message: "Tài khoản đang bị khóa hoặc chưa được duyệt." };
  }
  if (user.role === "student") {
    try {
      const access = await ensureFreeMembershipAccess(user);
      if (!access.schemaReady || access.granted < 1) {
        throw new Error("Kho quà tặng miễn phí đang được đồng bộ. Vui lòng thử lại sau ít phút.");
      }
      await registerExclusiveStudentSession(user);
    } catch (sessionError) {
      await supabase.auth.signOut({ scope: "local" });
      return { ok: false, message: sessionError instanceof Error ? sessionError.message : "Không tạo được phiên đăng nhập." };
    }
  }

  redirect(freeGiftLearningUrl());
}

export async function loginWithGoogleAction() {
  if (!isSupabaseConfigured()) redirect(publicAccountUrl({ mode: "login", reason: "oauth_unavailable" }));

  await clearSupabaseAuthCookies();
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: membershipUrl("/auth/callback"),
      queryParams: {
        prompt: "select_account",
      },
    },
  });

  if (error || !data.url) redirect(publicAccountUrl({ mode: "login", reason: "google_error" }));
  redirect(data.url);
}

export async function logoutAction() {
  if (isSupabaseConfigured()) {
    const user = await getAuthenticatedProfile();
    await removeOwnExclusiveSession(user?.id);
    const supabase = await createServerSupabaseClient();
    await supabase.auth.signOut({ scope: "local" });
    await clearSupabaseAuthCookies();
  }
  redirect(publicAccountUrl({ mode: "login" }));
}

export async function checkExclusiveSessionAction() {
  return heartbeatExclusiveSession();
}

export async function invalidateDisplacedSessionAction(expectedLeaseFingerprint: string) {
  return { cleared: await clearDisplacedExclusiveSession(expectedLeaseFingerprint) };
}

export async function saveProgressAction(payload: {
  courseId: string;
  lessonId: string;
  status: "in_progress" | "completed";
  watchSeconds?: number;
}) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Bạn cần đăng nhập lại.");
  const saved = await saveProgress(user, payload);
  revalidatePath("/courses");
  revalidatePath(`/learn/${payload.courseId}`);
  if (payload.status === "completed") after(() => createCourseCompletionNotification(user, payload.courseId));
  return saved;
}

export async function adminSaveCourseAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Bạn cần đăng nhập lại.");
  await adminSaveCourse(user, formData);
  revalidatePath("/admin");
  revalidatePath("/courses");
  return { ok: true };
}

export async function adminSaveSectionAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Bạn cần đăng nhập lại.");
  await adminSaveSection(user, formData);
  revalidatePath("/admin");
  return { ok: true };
}

export async function adminSaveLessonAction(input: LessonInput) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Bạn cần đăng nhập lại.");
  await adminSaveLesson(user, input);
  revalidatePath("/admin");
  revalidatePath(`/learn/${input.courseId}`);
  return { ok: true };
}

export async function adminBulkAddLessonsAction(courseId: string, sectionId: string, lines: string) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Bạn cần đăng nhập lại.");
  const result = await adminBulkAddLessons(user, courseId, sectionId, lines);
  revalidatePath("/admin");
  revalidatePath(`/learn/${courseId}`);
  return result;
}

export async function adminSaveUserAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Bạn cần đăng nhập lại.");
  await adminSaveUser(user, formData);
  revalidatePath("/admin");
  return { ok: true };
}

export async function adminSaveEnrollmentAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Bạn cần đăng nhập lại.");
  await adminSaveEnrollment(user, formData);
  const email = String(formData.get("email") || "").trim().toLowerCase();
  if (email) await createAutomaticNotificationForEmail(email, "Khóa học đã được cập nhật", "Quyền truy cập khóa học của con vừa được cập nhật.", `enrollment:${email}:${String(formData.get("courseId") || "")}:${Date.now()}`);
  revalidatePath("/admin");
  return { ok: true };
}

export async function adminProvisionMemberAction(input: MemberProvisionInput) {
  const user = await getCurrentUser();
  assertLearningManager(user);
  if(!user)throw new Error("Vui lòng đăng nhập lại.");
  const result = await provisionMemberAccess(input, { source: "admin", id: user.email, studentOnly: user.role === "manager" });
  await createAutomaticNotificationForEmail(input.email, "Tài khoản học đã sẵn sàng", "Quyền học của con đã được kích hoạt. Con có thể vào học ngay.", `provision:${result.member.userId}:${result.member.accessExpiresAt}`);
  revalidatePath("/admin");
  revalidatePath("/courses");
  return result;
}

export async function adminManageMemberAction(input: {
  email: string;
  action: "reset_password" | "suspend" | "activate" | "renew";
  durationDays?: number;
  password?: string;
}) {
  const user = await getCurrentUser();
  assertLearningManager(user);
  if(!user)throw new Error("Vui lòng đăng nhập lại.");
  const result = await manageMemberAccount(input, { source: "admin", id: user.email, studentOnly: user.role === "manager" });
  const copy = input.action === "renew" ? ["Quyền học đã được gia hạn", "Thời hạn học của con vừa được gia hạn."] : input.action === "suspend" ? ["Tài khoản tạm khóa", "Tài khoản học của con đang tạm khóa. Vui lòng liên hệ hỗ trợ."] : input.action === "activate" ? ["Tài khoản đã mở lại", "Tài khoản học của con đã được mở lại."] : ["Mật khẩu đã được cập nhật", "Mật khẩu tài khoản vừa được quản trị viên cập nhật."];
  await createAutomaticNotificationForEmail(input.email, copy[0], copy[1], `member:${input.action}:${result.member.userId}:${Date.now()}`, "/profile");
  revalidatePath("/admin");
  revalidatePath("/courses");
  return result;
}

export async function updateProfileAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Bạn cần đăng nhập lại.");
  const grade = Number(formData.get("currentGrade") || 0);
  await updateOwnProfile(user, { name: String(formData.get("name") || ""), phone: String(formData.get("phone") || ""), currentGrade: grade >= 1 && grade <= 12 ? grade : null });
  revalidatePath("/profile");
  redirect("/profile?saved=1");
}

export async function markNotificationReadAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Bạn cần đăng nhập lại.");
  await markNotificationRead(user, String(formData.get("notificationId") || ""));
  revalidatePath("/notifications");
  redirect("/notifications");
}

export async function createSupportRequestAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Bạn cần đăng nhập lại.");
  await createSupportRequest(user, formData);
  revalidatePath("/support");
  revalidatePath("/admin/communications");
  redirect("/support?sent=1");
}

export async function adminCreateNotificationAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") throw new Error("Bạn không có quyền quản trị.");
  let userId: string | null = null;
  const email = String(formData.get("email") || "").trim().toLowerCase();
  if (email) {
    const target = await adminListUsers(user, email, 1, 0);
    userId = target.items[0]?.id || null;
    if (!userId) throw new Error("Không tìm thấy học viên.");
  }
  await createNotification({ userId, title: String(formData.get("title") || ""), body: String(formData.get("body") || ""), href: String(formData.get("href") || ""), createdBy: user.email, status: String(formData.get("status") || "published") });
  revalidatePath("/admin/communications");
  redirect("/admin/communications?created=1");
}

export async function adminUpdateSupportStatusAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") throw new Error("Bạn không có quyền quản trị.");
  await updateSupportStatus(String(formData.get("id") || ""), String(formData.get("status") || "new"));
  revalidatePath("/admin/communications");
}

export async function adminUpdateNotificationStatusAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") throw new Error("Bạn không có quyền quản trị.");
  await updateNotificationStatus(String(formData.get("id") || ""), String(formData.get("status") || "archived"));
  revalidatePath("/admin/communications");
}

export async function adminListMembersAction(query: string, limit = 100) {
  const user = await getCurrentUser();
  assertLearningManager(user);
  if(!user)throw new Error("Vui lòng đăng nhập lại.");
  return listMemberAccounts({ query, limit });
}

export async function adminListUsersAction(query: string, pageSize: number, cursor: number) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Bạn cần đăng nhập lại.");
  return adminListUsers(user, query, pageSize, cursor);
}

export async function adminListEnrollmentsAction(courseId: string, query: string, pageSize: number, cursor: number) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Bạn cần đăng nhập lại.");
  return adminListEnrollments(user, courseId, query, pageSize, cursor);
}

export async function adminListCourseVideosAction(courseId: string, sectionId: string, pageSize: number, cursor: number) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Bạn cần đăng nhập lại.");
  return adminListCourseVideos(user, courseId, sectionId, pageSize, cursor);
}

export async function updateLessonInlineAction(payload: LessonInlineInput) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Bạn cần đăng nhập lại.");
  const lesson = await updateLessonInline(user, payload);
  revalidatePath("/admin");
  revalidatePath(`/admin/studio/${payload.courseId}`);
  revalidatePath(`/learn/${payload.courseId}`);
  return lesson;
}

export async function createVideoUploadAction(meta: VideoUploadMeta) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Bạn cần đăng nhập lại.");
  return createVideoUploadTicket(user, meta);
}

export async function completeVideoUploadAction(assetId: string) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Bạn cần đăng nhập lại.");
  const asset = await completeVideoUpload(user, assetId);
  revalidatePath("/admin");
  revalidatePath(`/admin/studio/${asset.courseId}`);
  revalidatePath(`/learn/${asset.courseId}`);
  return asset;
}

export async function refreshVideoAssetStatusAction(assetId: string) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Bạn cần đăng nhập lại.");
  const asset = await refreshVideoAssetStatus(user, assetId);
  revalidatePath(`/admin/studio/${asset.courseId}`);
  revalidatePath(`/learn/${asset.courseId}`);
  return asset;
}

export async function getVideoDownloadUrlAction(assetId: string) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Bạn cần đăng nhập lại.");
  return getVideoDownloadUrl(user, assetId);
}
