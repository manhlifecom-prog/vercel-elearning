"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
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
  setLessonFavorite,
  refreshVideoAssetStatus,
  saveProgress,
  updateLessonInline,
} from "@/lib/data";
import { clearSupabaseAuthCookies, createServerSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { listMemberAccounts, manageMemberAccount, provisionMemberAccess } from "@/lib/members";
import { ensureFreeMembershipAccess } from "@/lib/membership";
import { membershipUrl, publicAccountUrl } from "@/lib/app-origin";
import { consumeLearningReturnIntent } from "@/lib/learning-return-cookie";
import { postLoginUrl } from "@/lib/learning-routing";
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

  redirect(postLoginUrl(await consumeLearningReturnIntent()));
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
  return saved;
}

export async function setLessonFavoriteAction(payload: { courseId: string; lessonId: string; favorite: boolean }) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Bạn cần đăng nhập lại.");
  return setLessonFavorite(user, payload);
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
  revalidatePath("/admin");
  return { ok: true };
}

export async function adminProvisionMemberAction(input: MemberProvisionInput) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") throw new Error("Bạn không có quyền quản trị.");
  const result = await provisionMemberAccess(input, { source: "admin", id: user.email });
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
  if (!user || user.role !== "admin") throw new Error("Bạn không có quyền quản trị.");
  const result = await manageMemberAccount(input, { source: "admin", id: user.email });
  revalidatePath("/admin");
  revalidatePath("/courses");
  return result;
}

export async function adminListMembersAction(query: string, limit = 100) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") throw new Error("Bạn không có quyền quản trị.");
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
