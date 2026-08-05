import { unstable_noStore as noStore } from "next/cache";
import type {
  AdminData,
  AdminOverview,
  AppUser,
  Course,
  CourseDetail,
  Enrollment,
  Lesson,
  LessonInlineInput,
  LessonInput,
  ProgressRecord,
  ProgressSummary,
  RowStatus,
  Section,
  VideoAsset,
  VideoAssetStatus,
  VideoUploadMeta,
  VideoUploadTicket,
} from "./types";
import { decorateLesson, getVideoProviderInfo } from "./video";
import { createAdminSupabaseClient, createServerSupabaseClient, isSupabaseConfigured } from "./supabase/server";
import { demoSaveProgress, getDemoAdminData, getDemoCourse, getDemoDashboard } from "./demo-data";
import { requireAdmin } from "./auth";
import { listMemberAccounts } from "./members";
import { TVT_MEMBERSHIP_TENANT } from "./membership";
import {
  createCloudflareStreamCopy,
  createR2GetUrl,
  createR2PutUrl,
  isCloudflareVideoConfigured,
  makeR2VideoKey,
  getCloudflareStreamDetails,
} from "./cloudflare";

type DbClient = Awaited<ReturnType<typeof createServerSupabaseClient>>;

function dataClient() {
  const admin = createAdminSupabaseClient();
  if (!admin) {
    throw new Error("Thiếu SUPABASE_SERVICE_ROLE_KEY cho thao tác dữ liệu server.");
  }
  return admin;
}

function cleanQuery(value: string) {
  return String(value || "").trim().replace(/[%_]/g, "");
}

function makeId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function mapCourse(row: Record<string, unknown>): Course {
  return {
    id: String(row.id || row.course_id || ""),
    title: String(row.title || ""),
    subtitle: String(row.subtitle || ""),
    description: String(row.description || ""),
    coverUrl: String(row.cover_url || ""),
    status: (row.status as RowStatus) || "active",
    sortOrder: Number(row.sort_order || 0),
    accessModel: row.access_model === "free_membership" ? "free_membership" : "paid_entitlement",
    catalogVisibility: row.catalog_visibility === "public" ? "public" : "private",
    salesUrl: String(row.sales_url || ""),
  };
}

function mapSection(row: Record<string, unknown>): Section {
  return {
    id: String(row.id || row.section_id || ""),
    courseId: String(row.course_id || ""),
    title: String(row.title || ""),
    description: String(row.description || ""),
    status: (row.status as RowStatus) || "active",
    sortOrder: Number(row.sort_order || 0),
    totalDuration: String(row.total_duration || ""),
  };
}

function mapProgress(row: Record<string, unknown>): ProgressRecord {
  return {
    id: String(row.id || ""),
    userId: String(row.user_id || ""),
    courseId: String(row.course_id || ""),
    lessonId: String(row.lesson_id || ""),
    status: row.status === "completed" ? "completed" : "in_progress",
    watchSeconds: Number(row.watch_seconds || 0),
    completedAt: String(row.completed_at || ""),
    lastWatchedAt: String(row.last_watched_at || ""),
    updatedAt: String(row.updated_at || ""),
  };
}

function mapLesson(row: Record<string, unknown>): Lesson {
  return decorateLesson({
    id: String(row.id || row.lesson_id || ""),
    sectionId: String(row.section_id || ""),
    courseId: String(row.course_id || ""),
    title: String(row.title || ""),
    duration: String(row.duration || ""),
    label: String(row.label || ""),
    src: String(row.src || ""),
    thumb: String(row.thumb || ""),
    registerUrl: String(row.register_url || ""),
    intro: String(row.intro || ""),
    isImportant: Boolean(row.is_important),
    status: (row.status as RowStatus) || "active",
    sortOrder: Number(row.sort_order || 0),
    videoAssetId: row.video_asset_id ? String(row.video_asset_id) : "",
    videoAsset: null,
    downloadEnabled: Boolean(row.download_enabled),
    progress: null,
  });
}

function mapVideoAsset(row: Record<string, unknown>): VideoAsset {
  return {
    id: String(row.id || ""),
    courseId: String(row.course_id || ""),
    sectionId: String(row.section_id || ""),
    lessonId: String(row.lesson_id || ""),
    title: String(row.title || ""),
    sourceType: row.source_type === "external" ? "external" : "r2_stream",
    r2Key: String(row.r2_key || ""),
    streamUid: String(row.stream_uid || ""),
    streamStatus: (row.stream_status as VideoAssetStatus) || "uploading",
    streamPlaybackUrl: String(row.stream_playback_url || ""),
    thumbnailUrl: String(row.thumbnail_url || ""),
    originalFilename: String(row.original_filename || ""),
    sizeBytes: Number(row.size_bytes || 0),
    mimeType: String(row.mime_type || ""),
    downloadEnabled: Boolean(row.download_enabled),
    errorMessage: String(row.error_message || ""),
    createdAt: String(row.created_at || ""),
    updatedAt: String(row.updated_at || ""),
  };
}

function attachVideoAssetsToLessons(lessons: Lesson[], assets: VideoAsset[]) {
  const byLesson = new Map(assets.filter((asset) => asset.lessonId).map((asset) => [asset.lessonId, asset]));
  const byId = new Map(assets.map((asset) => [asset.id, asset]));

  return lessons.map((lesson) => {
    const asset = byLesson.get(lesson.id) || (lesson.videoAssetId ? byId.get(lesson.videoAssetId) : undefined);
    if (!asset) return lesson;

    const decorated = decorateLesson({
      ...lesson,
      src: asset.streamPlaybackUrl || lesson.src,
      thumb: asset.thumbnailUrl || lesson.thumb,
      videoAssetId: asset.id,
      videoAsset: asset,
      downloadEnabled: asset.downloadEnabled || lesson.downloadEnabled,
    });
    return decorated;
  });
}

async function fetchCourseVideoAssets(client: DbClient, courseId: string) {
  const { data, error } = await client
    .from("elearning_video_assets")
    .select("id,course_id,section_id,lesson_id,title,source_type,r2_key,stream_uid,stream_status,stream_playback_url,thumbnail_url,original_filename,size_bytes,mime_type,download_enabled,error_message,created_at,updated_at")
    .eq("course_id", courseId)
    .order("created_at", { ascending: false });
  if (error) {
    if (String(error.message || "").includes("video_assets")) return [];
    throw error;
  }
  return (data || []).map(mapVideoAsset);
}

function mapUser(row: Record<string, unknown>): AppUser {
  return {
    id: String(row.id || ""),
    email: String(row.email || ""),
    name: String(row.full_name || row.name || row.email || ""),
    role: row.role === "admin" ? "admin" : "student",
    status: (row.status as RowStatus) || "active",
    crmStudentId: String(row.crm_student_id || ""),
    phone: String(row.phone || ""),
    currentGrade: row.current_grade == null ? null : Number(row.current_grade),
    accountSource: String(row.account_source || "manual"),
    approvedAt: String(row.approved_at || ""),
  };
}

function mapEnrollment(row: Record<string, unknown>): Enrollment {
  return {
    id: String(row.id || ""),
    userId: String(row.user_id || ""),
    email: String(row.email || ""),
    courseId: String(row.course_id || ""),
    status: (row.status as RowStatus) || "active",
    courseTitle: String(row.course_title || ""),
    accessStartsAt: String(row.access_starts_at || ""),
    accessExpiresAt: String(row.access_expires_at || ""),
    accessDays: Number(row.access_days || 0),
    activationSource: String(row.activation_source || ""),
    crmOrderId: String(row.crm_order_id || ""),
    grantedBy: String(row.granted_by || ""),
    note: String(row.note || ""),
  };
}

function summarize(lessons: Lesson[], progressRows: ProgressRecord[]): ProgressSummary {
  const completed = new Set(progressRows.filter((row) => row.status === "completed").map((row) => row.lessonId));
  const latest = progressRows.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))[0];
  return {
    completedCount: completed.size,
    lessonCount: lessons.length,
    percent: lessons.length ? Math.round((completed.size * 100) / lessons.length) : 0,
    lastLessonId: latest?.lessonId || "",
  };
}

async function fetchCourses(client: DbClient, ids?: string[], includeDrafts = false) {
  let query = client
    .from("elearning_courses")
    .select("id,title,subtitle,description,cover_url,status,sort_order,access_model,catalog_visibility,sales_url")
    .eq("tenant_key", TVT_MEMBERSHIP_TENANT)
    .order("sort_order", { ascending: true });
  if (!includeDrafts) query = query.eq("status", "active");
  if (ids) {
    if (!ids.length) return [];
    query = query.in("id", ids);
  }
  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map(mapCourse);
}

function embeddedCount(row: Record<string, unknown>, key: string) {
  const value = row[key];
  if (!Array.isArray(value) || !value.length) return 0;
  const first = value[0] as Record<string, unknown>;
  return Number(first.count || 0);
}

async function fetchDashboardCourses(client: DbClient, user: AppUser): Promise<Course[]> {
  let query = client
    .from("elearning_courses")
    .select(`
      id,title,subtitle,description,cover_url,status,sort_order,access_model,catalog_visibility,sales_url,lesson_count,active_lesson_count,
      completed_stats:elearning_progress(count),
      latest_progress:elearning_progress(lesson_id,updated_at)
    `)
    .eq("tenant_key", TVT_MEMBERSHIP_TENANT)
    .eq("completed_stats.user_id", user.id)
    .eq("completed_stats.status", "completed")
    .eq("latest_progress.user_id", user.id)
    .order("updated_at", { referencedTable: "latest_progress", ascending: false })
    .limit(1, { referencedTable: "latest_progress" })
    .order("sort_order", { ascending: true });

  if (user.role !== "admin") {
    query = query.eq("status", "active");
  }

  const { data, error } = await query;
  if (error) throw error;

  return (data || []).map((rawRow) => {
    const row = rawRow as Record<string, unknown>;
    const course = mapCourse(row);
    const lessonCount = Number(user.role === "admin" ? row.lesson_count : row.active_lesson_count) || 0;
    const completedCount = embeddedCount(row, "completed_stats");
    const latestRows = Array.isArray(row.latest_progress) ? row.latest_progress : [];
    const latest = (latestRows[0] || {}) as Record<string, unknown>;
    return {
      ...course,
      lessonCount,
      progress: {
        completedCount,
        lessonCount,
        percent: lessonCount ? Math.round((completedCount * 100) / lessonCount) : 0,
        lastLessonId: String(latest.lesson_id || ""),
      },
    };
  });
}

function entitlementMatchesCourse(
  accessModel: Course["accessModel"],
  entitlementBasis: string,
) {
  if (accessModel === "free_membership") {
    return ["free_membership", "admin_manual", "legacy"].includes(entitlementBasis);
  }
  return ["verified_payment", "admin_manual", "legacy"].includes(entitlementBasis);
}

async function hasCourseAccess(client: DbClient, user: AppUser, courseId: string) {
  if (user.role === "admin") return true;
  const [{ data: course, error: courseError }, { data, error }] = await Promise.all([
    client
      .from("elearning_courses")
      .select("access_model")
      .eq("tenant_key", TVT_MEMBERSHIP_TENANT)
      .eq("id", courseId)
      .eq("status", "active")
      .maybeSingle(),
    client
      .from("elearning_enrollments")
      .select("access_starts_at,access_expires_at,entitlement_basis")
      .eq("tenant_key", TVT_MEMBERSHIP_TENANT)
      .eq("course_id", courseId)
      .eq("status", "active")
      .or(`user_id.eq.${user.id},email.eq.${user.email}`),
  ]);
  if (courseError) throw courseError;
  if (error) throw error;
  if (!course) return false;
  const accessModel = course.access_model === "free_membership" ? "free_membership" : "paid_entitlement";
  const now = Date.now();
  return (data || []).some((row) => {
    const startsAt = row.access_starts_at ? new Date(String(row.access_starts_at)).getTime() : 0;
    const expiresAt = row.access_expires_at ? new Date(String(row.access_expires_at)).getTime() : Number.POSITIVE_INFINITY;
    return startsAt <= now
      && expiresAt > now
      && entitlementMatchesCourse(accessModel, String(row.entitlement_basis || "legacy"));
  });
}

export async function getDashboard(user: AppUser) {
  noStore();
  if (!isSupabaseConfigured()) return getDemoDashboard(user);

  const client = dataClient();
  const enrollmentRequest = user.role === "admin"
    ? Promise.resolve({ data: [] as Array<Record<string, unknown>>, error: null })
    : client
      .from("elearning_enrollments")
      .select("course_id,access_starts_at,access_expires_at,entitlement_basis")
      .eq("tenant_key", TVT_MEMBERSHIP_TENANT)
      .eq("status", "active")
      .or(`user_id.eq.${user.id},email.eq.${user.email}`);

  const [allCourses, { data: enrollmentRows, error: enrollmentError }] = await Promise.all([
    fetchDashboardCourses(client, user),
    enrollmentRequest,
  ]);
  if (enrollmentError) throw enrollmentError;
  if (user.role === "admin") return allCourses;

  const now = Date.now();
  const accessibleCourseIds = new Set((enrollmentRows || [])
    .filter((row) => {
      const startsAt = row.access_starts_at ? new Date(String(row.access_starts_at)).getTime() : 0;
      const expiresAt = row.access_expires_at ? new Date(String(row.access_expires_at)).getTime() : Number.POSITIVE_INFINITY;
      return startsAt <= now && expiresAt > now;
    })
    .filter((row) => {
      const course = allCourses.find((candidate) => candidate.id === String(row.course_id));
      return Boolean(course && entitlementMatchesCourse(course.accessModel, String(row.entitlement_basis || "legacy")));
    })
    .map((row) => String(row.course_id)));

  return allCourses.filter((course) => accessibleCourseIds.has(course.id));
}

export type LessonFavoriteState = {
  available: boolean;
  lessonIds: string[];
};

function isMissingLessonFavorites(error: { message?: string; code?: string } | null) {
  return Boolean(error && (
    error.code === "42P01"
    || error.code === "PGRST205"
    || /elearning_lesson_favorites/i.test(String(error.message || ""))
  ));
}

export async function getLessonFavoriteState(user: AppUser, courseId: string): Promise<LessonFavoriteState> {
  noStore();
  if (!isSupabaseConfigured()) return { available: false, lessonIds: [] };
  const client = dataClient();
  if (!(await hasCourseAccess(client, user, courseId))) return { available: false, lessonIds: [] };
  const { data, error } = await client
    .from("elearning_lesson_favorites")
    .select("lesson_id")
    .eq("tenant_key", TVT_MEMBERSHIP_TENANT)
    .eq("user_id", user.id)
    .eq("course_id", courseId)
    .limit(1000);
  if (isMissingLessonFavorites(error)) return { available: false, lessonIds: [] };
  if (error) throw error;
  return {
    available: true,
    lessonIds: (data || []).map((row) => String(row.lesson_id || "")).filter(Boolean),
  };
}

export async function setLessonFavorite(user: AppUser, input: { courseId: string; lessonId: string; favorite: boolean }) {
  noStore();
  if (!isSupabaseConfigured()) return { available: false, favorite: false };
  const client = dataClient();
  if (!(await hasCourseAccess(client, user, input.courseId))) {
    throw new Error("Quyền học đã hết hạn hoặc không còn hiệu lực.");
  }
  const { data: lesson, error: lessonError } = await client
    .from("elearning_lessons")
    .select("id")
    .eq("id", input.lessonId)
    .eq("course_id", input.courseId)
    .eq("status", "active")
    .maybeSingle();
  if (lessonError) throw lessonError;
  if (!lesson) throw new Error("Bài học không tồn tại trong khóa đang mở.");

  const query = input.favorite
    ? client.from("elearning_lesson_favorites").upsert({
      tenant_key: TVT_MEMBERSHIP_TENANT,
      user_id: user.id,
      course_id: input.courseId,
      lesson_id: input.lessonId,
    }, { onConflict: "user_id,course_id,lesson_id" })
    : client.from("elearning_lesson_favorites")
      .delete()
      .eq("tenant_key", TVT_MEMBERSHIP_TENANT)
      .eq("user_id", user.id)
      .eq("course_id", input.courseId)
      .eq("lesson_id", input.lessonId);
  const { error } = await query;
  if (isMissingLessonFavorites(error)) return { available: false, favorite: false };
  if (error) throw error;
  return { available: true, favorite: input.favorite };
}

export async function getCourseDetail(user: AppUser, courseId: string): Promise<CourseDetail | null> {
  noStore();
  if (!isSupabaseConfigured()) return getDemoCourse(user, courseId);

  const client = dataClient();
  let courseRequest = client
    .from("elearning_courses")
    .select("id,title,subtitle,description,cover_url,status,sort_order,access_model,catalog_visibility,sales_url")
    .eq("tenant_key", TVT_MEMBERSHIP_TENANT)
    .eq("id", courseId);
  let sectionRequest = client
    .from("elearning_sections")
    .select("id,course_id,title,description,status,sort_order,total_duration")
    .eq("course_id", courseId)
    .order("sort_order", { ascending: true });
  let lessonRequest = client
    .from("elearning_lessons")
    .select("id,section_id,course_id,title,duration,label,src,thumb,register_url,intro,is_important,status,sort_order,video_asset_id,download_enabled")
    .eq("course_id", courseId)
    .order("sort_order", { ascending: true });

  if (user.role !== "admin") {
    courseRequest = courseRequest.eq("status", "active");
    sectionRequest = sectionRequest.eq("status", "active");
    lessonRequest = lessonRequest.eq("status", "active");
  }

  const [allowed, { data: courseRow, error: courseError }, { data: sectionRows, error: sectionError }, { data: lessonRows, error: lessonError }, { data: progressRows, error: progressError }, videoAssets] = await Promise.all([
    hasCourseAccess(client, user, courseId),
    courseRequest.maybeSingle(),
    sectionRequest,
    lessonRequest,
    client
      .from("elearning_progress")
      .select("id,user_id,course_id,lesson_id,status,watch_seconds,completed_at,last_watched_at,updated_at")
      .eq("user_id", user.id)
      .eq("course_id", courseId),
    fetchCourseVideoAssets(client, courseId),
  ]);

  if (courseError) throw courseError;
  if (sectionError) throw sectionError;
  if (lessonError) throw lessonError;
  if (progressError) throw progressError;
  if (!allowed || !courseRow) return null;
  const progressByLesson = new Map((progressRows || []).map((row) => [String(row.lesson_id), mapProgress(row)]));
  const lessons = attachVideoAssetsToLessons((lessonRows || []).map(mapLesson), videoAssets)
    .map((lesson) => ({
      ...lesson,
      progress: progressByLesson.get(lesson.id) || null,
    }));
  const sections = (sectionRows || [])
    .map(mapSection)
    .map((section) => ({
      ...section,
      lessons: lessons.filter((lesson) => lesson.sectionId === section.id),
    }));

  return {
    ...mapCourse(courseRow),
    lessonCount: lessons.length,
    progress: summarize(lessons, Array.from(progressByLesson.values())),
    sections,
  };
}

export async function saveProgress(user: AppUser, payload: { courseId: string; lessonId: string; status: "in_progress" | "completed"; watchSeconds?: number }) {
  noStore();
  if (!isSupabaseConfigured()) return demoSaveProgress(user, payload.courseId, payload.lessonId, payload.status);

  const client = dataClient();
  if (!(await hasCourseAccess(client, user, payload.courseId))) {
    throw new Error("Quyền học đã hết hạn hoặc không còn hiệu lực.");
  }
  const { data: existing, error: existingError } = await client
    .from("elearning_progress")
    .select("status,watch_seconds,completed_at")
    .eq("user_id", user.id)
    .eq("course_id", payload.courseId)
    .eq("lesson_id", payload.lessonId)
    .maybeSingle();
  if (existingError) throw existingError;

  const now = new Date().toISOString();
  const alreadyCompleted = existing?.status === "completed";
  const finalStatus = alreadyCompleted ? "completed" : payload.status;
  const patch = {
    user_id: user.id,
    course_id: payload.courseId,
    lesson_id: payload.lessonId,
    status: finalStatus,
    watch_seconds: Math.max(Number(existing?.watch_seconds || 0), Math.max(0, Math.floor(Number(payload.watchSeconds || 0)))),
    completed_at: alreadyCompleted ? existing.completed_at : finalStatus === "completed" ? now : null,
    last_watched_at: now,
    updated_at: now,
  };
  const { data, error } = await client
    .from("elearning_progress")
    .upsert(patch, { onConflict: "user_id,course_id,lesson_id" })
    .select("*")
    .single();
  if (error) throw error;
  return mapProgress(data);
}

export async function getAdminData(user: AppUser): Promise<AdminData> {
  noStore();
  requireAdmin(user);
  if (!isSupabaseConfigured()) return getDemoAdminData();

  const [overview, users, videos, enrollments, members] = await Promise.all([
    getAdminOverview(user),
    adminListUsers(user, "", 50, 0),
    adminListCourseVideos(user, "", "", 120, 0),
    adminListEnrollments(user, "", "", 50, 0),
    listMemberAccounts({ limit: 100 }),
  ]);

  return {
    ...overview,
    users: users.items,
    sections: videos.sections,
    lessons: videos.lessons,
    enrollments: enrollments.items,
    videoAssets: videos.videoAssets || [],
    members,
  };
}

export async function getAdminOverview(user: AppUser): Promise<AdminOverview> {
  noStore();
  requireAdmin(user);
  if (!isSupabaseConfigured()) {
    const data = getDemoAdminData();
    return { counts: data.counts, courses: data.courses };
  }

  const client = dataClient();
  const [{ count: userCount }, { count: courseCount }, { count: lessonCount }, { count: enrollmentCount }, courses] =
    await Promise.all([
      client.from("elearning_profiles").select("*", { count: "exact", head: true }).eq("tenant_key", TVT_MEMBERSHIP_TENANT),
      client.from("elearning_courses").select("*", { count: "exact", head: true }).eq("tenant_key", TVT_MEMBERSHIP_TENANT),
      client.from("elearning_lessons").select("*", { count: "exact", head: true }),
      client.from("elearning_enrollments").select("*", { count: "exact", head: true }),
      fetchCourses(client, undefined, true),
    ]);

  return {
    counts: {
      users: userCount || 0,
      courses: courseCount || 0,
      lessons: lessonCount || 0,
      enrollments: enrollmentCount || 0,
    },
    courses,
  };
}

export async function adminListUsers(user: AppUser, query = "", pageSize = 50, cursor = 0) {
  noStore();
  requireAdmin(user);
  if (!isSupabaseConfigured()) {
    const all = getDemoAdminData().users.filter((item) => {
      const q = cleanQuery(query).toLowerCase();
      return !q || item.email.includes(q) || item.name.toLowerCase().includes(q);
    });
    return { items: all.slice(cursor, cursor + pageSize), nextCursor: cursor + pageSize < all.length ? cursor + pageSize : null, total: all.length };
  }
  const client = dataClient();
  let request = client
    .from("elearning_profiles")
    .select("id,email,full_name,role,status,crm_student_id,phone,current_grade,account_source,approved_at", { count: "exact" })
    .eq("tenant_key", TVT_MEMBERSHIP_TENANT)
    .order("created_at", { ascending: false })
    .range(cursor, cursor + pageSize - 1);
  const q = cleanQuery(query);
  if (q) request = request.or(`email.ilike.%${q}%,full_name.ilike.%${q}%`);
  const { data, error, count } = await request;
  if (error) throw error;
  const nextCursor = cursor + pageSize < (count || 0) ? cursor + pageSize : null;
  return { items: (data || []).map(mapUser), nextCursor, total: count || 0 };
}

export async function adminListEnrollments(user: AppUser, courseId = "", query = "", pageSize = 50, cursor = 0) {
  noStore();
  requireAdmin(user);
  if (!isSupabaseConfigured()) {
    const all = getDemoAdminData().enrollments.filter((item) => {
      const q = cleanQuery(query).toLowerCase();
      return (!courseId || item.courseId === courseId) && (!q || item.email.includes(q) || item.courseTitle?.toLowerCase().includes(q));
    });
    return { items: all.slice(cursor, cursor + pageSize), nextCursor: cursor + pageSize < all.length ? cursor + pageSize : null, total: all.length };
  }
  const client = dataClient();
  let request = client
    .from("elearning_enrollments")
    .select("id,user_id,email,course_id,status,access_starts_at,access_expires_at,access_days,activation_source,crm_order_id,granted_by,note", { count: "exact" })
    .eq("tenant_key", TVT_MEMBERSHIP_TENANT)
    .order("created_at", { ascending: false })
    .range(cursor, cursor + pageSize - 1);
  if (courseId) request = request.eq("course_id", courseId);
  const q = cleanQuery(query);
  if (q) request = request.or(`email.ilike.%${q}%,course_id.ilike.%${q}%`);
  const { data, error, count } = await request;
  if (error) throw error;
  const nextCursor = cursor + pageSize < (count || 0) ? cursor + pageSize : null;
  return { items: (data || []).map(mapEnrollment), nextCursor, total: count || 0 };
}

export async function adminListCourseVideos(user: AppUser, courseId = "", sectionId = "", pageSize = 120, cursor = 0) {
  noStore();
  requireAdmin(user);
  if (!isSupabaseConfigured()) {
    const data = getDemoAdminData();
    const selectedCourseId = courseId || data.courses[0]?.id || "";
    const filteredLessons = data.lessons.filter((lesson) => lesson.courseId === selectedCourseId && (!sectionId || lesson.sectionId === sectionId));
    return {
      sections: data.sections.filter((section) => section.courseId === selectedCourseId),
      lessons: filteredLessons.slice(cursor, cursor + pageSize),
      videoAssets: data.videoAssets.filter((asset) => asset.courseId === selectedCourseId),
      nextCursor: cursor + pageSize < filteredLessons.length ? cursor + pageSize : null,
      total: filteredLessons.length,
    };
  }

  const client = dataClient();
  const selectedCourseId = courseId || (await fetchCourses(client, undefined, true))[0]?.id || "";
  if (!selectedCourseId) return { sections: [], lessons: [], nextCursor: null, total: 0 };

  let lessonRequest = client
    .from("elearning_lessons")
    .select("*", { count: "exact" })
    .eq("course_id", selectedCourseId)
    .order("sort_order", { ascending: true })
    .range(cursor, cursor + pageSize - 1);
  if (sectionId) lessonRequest = lessonRequest.eq("section_id", sectionId);
  const [{ data: sectionRows }, { data: lessonRows, error, count }, videoAssets] = await Promise.all([
    client.from("elearning_sections").select("*").eq("course_id", selectedCourseId).order("sort_order", { ascending: true }),
    lessonRequest,
    fetchCourseVideoAssets(client, selectedCourseId),
  ]);
  if (error) throw error;
  const nextCursor = cursor + pageSize < (count || 0) ? cursor + pageSize : null;
  const lessons = attachVideoAssetsToLessons((lessonRows || []).map(mapLesson), videoAssets);
  return {
    sections: (sectionRows || []).map(mapSection),
    lessons,
    videoAssets,
    nextCursor,
    total: count || 0,
  };
}

export async function adminSaveCourse(user: AppUser, form: FormData) {
  noStore();
  requireAdmin(user);
  if (!isSupabaseConfigured()) return { ok: true };
  const client = dataClient();
  const id = String(form.get("id") || "").trim() || makeId("course");
  const { error } = await client.from("elearning_courses").upsert({
    id,
    tenant_key: TVT_MEMBERSHIP_TENANT,
    title: String(form.get("title") || "").trim(),
    subtitle: String(form.get("subtitle") || "").trim(),
    description: String(form.get("description") || "").trim(),
    cover_url: String(form.get("coverUrl") || "").trim(),
    status: String(form.get("status") || "active"),
    sort_order: Number(form.get("sortOrder") || 0),
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
  return { ok: true };
}

export async function adminSaveSection(user: AppUser, form: FormData) {
  noStore();
  requireAdmin(user);
  if (!isSupabaseConfigured()) return { ok: true };
  const client = dataClient();
  const id = String(form.get("id") || "").trim() || makeId("section");
  const { error } = await client.from("elearning_sections").upsert({
    id,
    course_id: String(form.get("courseId") || "").trim(),
    title: String(form.get("title") || "").trim(),
    description: String(form.get("description") || "").trim(),
    total_duration: String(form.get("totalDuration") || "").trim(),
    status: String(form.get("status") || "active"),
    sort_order: Number(form.get("sortOrder") || 0),
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
  return { ok: true };
}

export async function adminSaveLesson(user: AppUser, input: LessonInput) {
  noStore();
  requireAdmin(user);
  if (!isSupabaseConfigured()) return { ok: true };
  const client = dataClient();
  const provider = getVideoProviderInfo(input.src);
  const { error } = await client.from("elearning_lessons").upsert({
    id: input.id || makeId("lesson"),
    course_id: input.courseId,
    section_id: input.sectionId,
    title: input.title,
    src: input.src,
    duration: input.duration || "",
    label: input.label || "",
    intro: input.intro || "",
    status: input.status || "active",
    sort_order: input.sortOrder || 0,
    is_important: Boolean(input.isImportant),
    provider_type: provider.provider,
    embed_url: provider.embed,
    thumb: provider.thumb,
    download_enabled: Boolean(input.downloadEnabled),
    video_asset_id: input.videoAssetId || null,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
  return { ok: true };
}

export async function adminBulkAddLessons(user: AppUser, courseId: string, sectionId: string, lines: string) {
  noStore();
  requireAdmin(user);
  const items = String(lines || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const parts = line.split("|").map((part) => part.trim());
      const src = parts.length > 1 ? parts[parts.length - 1] : line;
      const title = parts.length > 1 ? parts[0] : `Video ${index + 1}`;
      const duration = parts.length > 2 ? parts[1] : "";
      const provider = getVideoProviderInfo(src);
      return {
        id: makeId("lesson"),
        course_id: courseId,
        section_id: sectionId,
        title,
        src,
        duration,
        label: String(index + 1),
        intro: "",
        status: "active",
        sort_order: index + 1,
        is_important: false,
        provider_type: provider.provider,
        embed_url: provider.embed,
        thumb: provider.thumb,
        updated_at: new Date().toISOString(),
      };
    });
  if (!items.length) throw new Error("Bạn chưa dán link video.");
  if (!isSupabaseConfigured()) return { ok: true, count: items.length };
  const client = dataClient();
  const { error } = await client.from("elearning_lessons").insert(items);
  if (error) throw error;
  return { ok: true, count: items.length };
}

export async function adminSaveUser(user: AppUser, form: FormData) {
  noStore();
  requireAdmin(user);
  if (!isSupabaseConfigured()) return { ok: true };
  const client = dataClient();
  const email = String(form.get("email") || "").trim().toLowerCase();
  const name = String(form.get("name") || email).trim();
  const role = String(form.get("role") || "student") === "admin" ? "admin" : "student";
  const status = String(form.get("status") || "active");
  const password = String(form.get("password") || "");
  const existing = await client.from("elearning_profiles").select("id").eq("tenant_key", TVT_MEMBERSHIP_TENANT).eq("email", email).maybeSingle();
  let id = existing.data?.id as string | undefined;

  if (!id) {
    if (!password) throw new Error("Cần mật khẩu khi tạo học viên mới.");
    const created = await client.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name },
    });
    if (created.error) throw created.error;
    id = created.data.user?.id;
  } else if (password) {
    const updated = await client.auth.admin.updateUserById(id, { password });
    if (updated.error) throw updated.error;
  }

  if (!id) throw new Error("Không tạo được tài khoản.");
  const { error } = await client.from("elearning_profiles").upsert({
    id,
    tenant_key: TVT_MEMBERSHIP_TENANT,
    email,
    full_name: name,
    role,
    status,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
  return { ok: true };
}

export async function adminSaveEnrollment(user: AppUser, form: FormData) {
  noStore();
  requireAdmin(user);
  if (!isSupabaseConfigured()) return { ok: true };
  const client = dataClient();
  const email = String(form.get("email") || "").trim().toLowerCase();
  const courseId = String(form.get("courseId") || "").trim();
  const status = String(form.get("status") || "active");
  const profile = await client.from("elearning_profiles").select("id").eq("tenant_key", TVT_MEMBERSHIP_TENANT).eq("email", email).maybeSingle();
  const { error } = await client.from("elearning_enrollments").upsert(
    {
      user_id: profile.data?.id || null,
      tenant_key: TVT_MEMBERSHIP_TENANT,
      email,
      course_id: courseId,
      status,
      activation_source: "manual",
      entitlement_basis: "admin_manual",
      payment_evidence_id: null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "email,course_id" },
  );
  if (error) throw error;
  return { ok: true };
}

export async function updateLessonInline(user: AppUser, payload: LessonInlineInput) {
  noStore();
  requireAdmin(user);
  if (!payload.id || !payload.courseId) throw new Error("Thiếu bài học cần chỉnh sửa.");
  if (!isSupabaseConfigured()) return { ok: true };

  const client = dataClient();
  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (payload.sectionId !== undefined) patch.section_id = payload.sectionId;
  if (payload.title !== undefined) patch.title = payload.title.trim();
  if (payload.duration !== undefined) patch.duration = payload.duration.trim();
  if (payload.label !== undefined) patch.label = payload.label.trim();
  if (payload.intro !== undefined) patch.intro = payload.intro.trim();
  if (payload.status !== undefined) patch.status = payload.status;
  if (payload.sortOrder !== undefined) patch.sort_order = Number(payload.sortOrder || 0);
  if (payload.isImportant !== undefined) patch.is_important = Boolean(payload.isImportant);
  if (payload.downloadEnabled !== undefined) patch.download_enabled = Boolean(payload.downloadEnabled);
  if (payload.src !== undefined) {
    const provider = getVideoProviderInfo(payload.src);
    patch.src = payload.src.trim();
    patch.provider_type = provider.provider;
    patch.embed_url = provider.embed;
    patch.thumb = provider.thumb;
  }

  const { data, error } = await client
    .from("elearning_lessons")
    .update(patch)
    .eq("id", payload.id)
    .eq("course_id", payload.courseId)
    .select("*")
    .single();
  if (error) throw error;

  if (payload.downloadEnabled !== undefined) {
    await client
      .from("elearning_video_assets")
      .update({ download_enabled: Boolean(payload.downloadEnabled), updated_at: new Date().toISOString() })
      .eq("lesson_id", payload.id);
  }

  return mapLesson(data);
}

function makeDemoAsset(meta: VideoUploadMeta, status: VideoAssetStatus = "uploading"): VideoAsset {
  const now = new Date().toISOString();
  return {
    id: makeId("asset"),
    courseId: meta.courseId,
    sectionId: meta.sectionId,
    lessonId: meta.lessonId || makeId("lesson"),
    title: meta.title || meta.filename || "Video mới",
    sourceType: "r2_stream",
    r2Key: `demo/${meta.filename || "video.mp4"}`,
    streamUid: status === "ready" ? "demo-stream" : "",
    streamStatus: status,
    streamPlaybackUrl: status === "ready" ? "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4" : "",
    thumbnailUrl: "",
    originalFilename: meta.filename || "video.mp4",
    sizeBytes: Number(meta.sizeBytes || 0),
    mimeType: meta.mimeType || "video/mp4",
    downloadEnabled: Boolean(meta.downloadEnabled),
    errorMessage: "",
    createdAt: now,
    updatedAt: now,
  };
}

export async function createVideoUploadTicket(user: AppUser, meta: VideoUploadMeta): Promise<VideoUploadTicket> {
  noStore();
  requireAdmin(user);

  if (!meta.courseId || !meta.sectionId) throw new Error("Chọn khóa học và phần học trước khi upload.");
  if (!meta.filename) throw new Error("Thiếu tên file video.");
  if (!/^video\//i.test(meta.mimeType || "")) throw new Error("Chỉ hỗ trợ file video.");

  if (!isSupabaseConfigured()) {
    return {
      asset: makeDemoAsset(meta),
      uploadUrl: "demo://upload",
      method: "PUT",
      headers: { "Content-Type": meta.mimeType || "video/mp4" },
      demoMode: true,
    };
  }

  if (!isCloudflareVideoConfigured()) {
    throw new Error("Cloudflare chưa được cấu hình đủ env để upload video.");
  }

  const client = dataClient();
  const lessonId = meta.lessonId || makeId("lesson");
  const now = new Date().toISOString();

  if (!meta.lessonId) {
    const { error: lessonError } = await client.from("elearning_lessons").insert({
      id: lessonId,
      course_id: meta.courseId,
      section_id: meta.sectionId,
      title: meta.title || meta.filename,
      duration: "",
      label: "",
      src: "",
      intro: "",
      is_important: false,
      status: "active",
      sort_order: 999,
      provider_type: "",
      embed_url: "",
      download_enabled: Boolean(meta.downloadEnabled),
      updated_at: now,
    });
    if (lessonError) throw lessonError;
  }

  const r2Key = makeR2VideoKey(meta.courseId, meta.filename);
  const { data, error } = await client
    .from("elearning_video_assets")
    .insert({
      course_id: meta.courseId,
      section_id: meta.sectionId,
      lesson_id: lessonId,
      title: meta.title || meta.filename,
      source_type: "r2_stream",
      r2_key: r2Key,
      stream_status: "uploading",
      original_filename: meta.filename,
      size_bytes: Number(meta.sizeBytes || 0),
      mime_type: meta.mimeType || "video/mp4",
      download_enabled: Boolean(meta.downloadEnabled),
      updated_at: now,
    })
    .select("*")
    .single();
  if (error) throw error;

  const asset = mapVideoAsset(data);
  const { error: lessonUpdateError } = await client
    .from("elearning_lessons")
    .update({
      video_asset_id: asset.id,
      download_enabled: asset.downloadEnabled,
      updated_at: now,
    })
    .eq("id", lessonId);
  if (lessonUpdateError) throw lessonUpdateError;

  const uploadUrl = await createR2PutUrl({ key: r2Key, mimeType: meta.mimeType || "video/mp4" });
  return {
    asset,
    uploadUrl,
    method: "PUT",
    headers: { "Content-Type": meta.mimeType || "video/mp4" },
  };
}

export async function completeVideoUpload(user: AppUser, assetId: string) {
  noStore();
  requireAdmin(user);

  if (!assetId) throw new Error("Thiếu video asset.");
  if (!isSupabaseConfigured()) {
    return makeDemoAsset(
      {
        courseId: "course_math_foundation",
        sectionId: "sec_parent",
        lessonId: "lesson_01",
        title: "Demo upload",
        filename: "demo.mp4",
        sizeBytes: 0,
        mimeType: "video/mp4",
      },
      "ready",
    );
  }

  if (!isCloudflareVideoConfigured()) {
    throw new Error("Cloudflare chưa được cấu hình đủ env để xử lý video.");
  }

  const client = dataClient();
  const { data: existing, error: readError } = await client.from("elearning_video_assets").select("*").eq("id", assetId).single();
  if (readError) throw readError;
  const asset = mapVideoAsset(existing);

  const sourceUrl = await createR2GetUrl(asset.r2Key, 60 * 60 * 6);
  const copied = await createCloudflareStreamCopy({ sourceUrl, title: asset.title });
  const now = new Date().toISOString();
  const { data, error } = await client
    .from("elearning_video_assets")
    .update({
      stream_uid: copied.uid,
      stream_status: copied.status,
      stream_playback_url: copied.playbackUrl,
      thumbnail_url: copied.thumbnailUrl,
      error_message: copied.errorMessage,
      updated_at: now,
    })
    .eq("id", asset.id)
    .select("*")
    .single();
  if (error) throw error;

  const updated = mapVideoAsset(data);
  if (updated.lessonId) {
    const provider = getVideoProviderInfo(updated.streamPlaybackUrl);
    await client
      .from("elearning_lessons")
      .update({
        src: updated.streamPlaybackUrl,
        thumb: updated.thumbnailUrl,
        provider_type: provider.provider,
        embed_url: provider.embed,
        video_asset_id: updated.id,
        download_enabled: updated.downloadEnabled,
        updated_at: now,
      })
      .eq("id", updated.lessonId);
  }
  return updated;
}

export async function refreshVideoAssetStatus(user: AppUser, assetId: string) {
  noStore();
  requireAdmin(user);

  if (!assetId) throw new Error("Thiếu video asset.");
  if (!isSupabaseConfigured()) return makeDemoAsset({ courseId: "course_math_foundation", sectionId: "sec_parent", title: "Demo", filename: "demo.mp4", sizeBytes: 0, mimeType: "video/mp4" }, "ready");
  if (!isCloudflareVideoConfigured()) throw new Error("Cloudflare chưa được cấu hình đủ env.");

  const client = dataClient();
  const { data: existing, error: readError } = await client.from("elearning_video_assets").select("*").eq("id", assetId).single();
  if (readError) throw readError;
  const asset = mapVideoAsset(existing);
  if (!asset.streamUid) return asset;

  const details = await getCloudflareStreamDetails(asset.streamUid);
  const now = new Date().toISOString();
  const { data, error } = await client
    .from("elearning_video_assets")
    .update({
      stream_status: details.status,
      stream_playback_url: details.playbackUrl,
      thumbnail_url: details.thumbnailUrl,
      error_message: details.errorMessage,
      updated_at: now,
    })
    .eq("id", asset.id)
    .select("*")
    .single();
  if (error) throw error;

  const updated = mapVideoAsset(data);
  if (updated.lessonId && updated.streamPlaybackUrl) {
    const provider = getVideoProviderInfo(updated.streamPlaybackUrl);
    await client
      .from("elearning_lessons")
      .update({
        src: updated.streamPlaybackUrl,
        thumb: updated.thumbnailUrl,
        provider_type: provider.provider,
        embed_url: provider.embed,
        updated_at: now,
      })
      .eq("id", updated.lessonId);
  }
  return updated;
}

export async function getVideoDownloadUrl(user: AppUser, assetId: string) {
  noStore();
  if (!user) throw new Error("Bạn cần đăng nhập lại.");
  if (!assetId) throw new Error("Thiếu video asset.");

  if (!isSupabaseConfigured()) {
    return { url: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4", filename: "demo.mp4" };
  }

  if (!isCloudflareVideoConfigured()) throw new Error("Cloudflare chưa được cấu hình đủ env.");

  const client = dataClient();
  const { data, error } = await client.from("elearning_video_assets").select("*").eq("id", assetId).single();
  if (error) throw error;
  const asset = mapVideoAsset(data);

  if (user.role !== "admin") {
    if (!asset.downloadEnabled) throw new Error("Bài học này chưa bật quyền tải xuống.");
    const allowedCourses = await getDashboard(user);
    if (!allowedCourses.some((course) => course.id === asset.courseId)) throw new Error("Bạn không có quyền tải video này.");
  }

  const url = await createR2GetUrl(asset.r2Key, 60 * 15);
  return { url, filename: asset.originalFilename || `${asset.title || "video"}.mp4` };
}
