import { timingSafeEqual } from "node:crypto";
import { unstable_noStore as noStore } from "next/cache";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { getVideoProviderInfo } from "@/lib/video";
import { TVT_FREE_GIFT_COURSE_ID } from "@/lib/app-origin";

import { computeWorkshopMaterialExpiry, makeWorkshopMaterialShortId } from "@/lib/workshop-material-policy";
export { computeWorkshopMaterialExpiry, makeWorkshopMaterialShortId } from "@/lib/workshop-material-policy";
export const WORKSHOP_MATERIAL_PUBLIC_ORIGIN = "https://thayvinhtoan.vn";

export type WorkshopMaterialLesson = {
  id: string;
  title: string;
  intro: string;
  duration: string;
  label: string;
  important: boolean;
  provider: "iframe" | "video" | "link";
  providerName: string;
  playbackUrl: string;
  thumbnailUrl: string;
};

export type WorkshopMaterialSection = {
  id: string;
  title: string;
  description: string;
  lessons: WorkshopMaterialLesson[];
};

export type WorkshopMaterialManifest = {
  courseId: string;
  title: string;
  subtitle: string;
  description: string;
  coverUrl: string;
  capturedAt: string;
  sections: WorkshopMaterialSection[];
};

type AccessRow = {
  id: string;
  project_id: string;
  run_key: string;
  workshop_id: string;
  flow_id: string;
  cycle_date: string | null;
  short_id: string;
  course_id: string;
  kind: "production" | "preview";
  status: "pending" | "active" | "expired" | "revoked";
  manifest_json: WorkshopMaterialManifest | null;
  activated_at: string | null;
  expires_at: string | null;
  first_sent_job_id: string;
  idempotency_key: string;
  activation_key: string | null;
  revoke_key: string | null;
  revision: number;
  created_at: string;
  updated_at: string;
};

export type WorkshopMaterialAccess = {
  projectId: string;
  runKey: string;
  workshopId: string;
  flowId: string;
  cycleDate: string;
  shortId: string;
  url: string;
  courseId: string;
  kind: "production" | "preview";
  status: "pending" | "active" | "expired" | "revoked";
  manifest: WorkshopMaterialManifest | null;
  activatedAt: string;
  expiresAt: string;
  firstSentJobId: string;
  revision: number;
};

function adminClient() {
  const client = createAdminSupabaseClient();
  if (!client) throw new Error("Thiếu cấu hình Supabase cho bộ tài liệu hội thảo.");
  return client;
}

function rowToAccess(row: AccessRow): WorkshopMaterialAccess {
  const now = Date.now();
  const expiresAt = String(row.expires_at || "");
  const expired = row.status === "active" && expiresAt && Date.parse(expiresAt) <= now;
  return {
    projectId: row.project_id,
    runKey: row.run_key,
    workshopId: row.workshop_id,
    flowId: row.flow_id,
    cycleDate: String(row.cycle_date || ""),
    shortId: row.short_id,
    url: `${WORKSHOP_MATERIAL_PUBLIC_ORIGIN}/tailieu/${row.short_id}`,
    courseId: row.course_id,
    kind: row.kind,
    status: expired ? "expired" : row.status,
    manifest: row.manifest_json,
    activatedAt: String(row.activated_at || ""),
    expiresAt,
    firstSentJobId: row.first_sent_job_id,
    revision: Number(row.revision || 1),
  };
}

function safeEqual(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function authorizeWorkshopMaterialRequest(request: Request) {
  const expected = String(process.env.WORKSHOP_MATERIAL_SHARED_SECRET || "").trim();
  const header = request.headers.get("authorization") || "";
  const actual = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  return Boolean(expected && actual && safeEqual(expected, actual));
}

export function assertAllowedWorkshopMaterialProject(projectId: string) {
  const allowed = String(process.env.WORKSHOP_MATERIAL_ALLOWED_PROJECT_IDS || "project-thay-vinh-toan")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  if (!allowed.includes(projectId)) throw new Error("Dự án không được phép tạo bộ tài liệu hội thảo.");
}

function required(value: unknown, label: string, max = 300) {
  const text = String(value || "").trim().slice(0, max);
  if (!text) throw new Error(`Thiếu ${label}.`);
  return text;
}

function requiredInitialRevision(value: unknown) {
  if (Number(value) !== 1) throw new Error("Revision khởi tạo link tài liệu phải bằng 1.");
}

async function buildCourseManifest(courseId = TVT_FREE_GIFT_COURSE_ID): Promise<WorkshopMaterialManifest> {
  if (courseId !== TVT_FREE_GIFT_COURSE_ID) throw new Error("Chỉ Khóa Bí mật được phép phát hành qua link hội thảo.");
  const client = adminClient();
  const [{ data: course, error: courseError }, { data: sections, error: sectionError }, { data: lessons, error: lessonError }, { data: assets, error: assetError }] = await Promise.all([
    client.from("elearning_courses").select("id,title,subtitle,description,cover_url,status").eq("id", courseId).eq("status", "active").maybeSingle(),
    client.from("elearning_sections").select("id,title,description,sort_order").eq("course_id", courseId).eq("status", "active").order("sort_order", { ascending: true }),
    client.from("elearning_lessons").select("id,section_id,title,intro,duration,label,src,thumb,is_important,sort_order,provider_type,embed_url,video_asset_id").eq("course_id", courseId).eq("status", "active").order("sort_order", { ascending: true }),
    client.from("elearning_video_assets").select("id,lesson_id,stream_status,stream_playback_url,thumbnail_url").eq("course_id", courseId).eq("stream_status", "ready"),
  ]);
  if (courseError) throw courseError;
  if (sectionError) throw sectionError;
  if (lessonError) throw lessonError;
  if (assetError && !String(assetError.message || "").includes("video_assets")) throw assetError;
  if (!course) throw new Error("Khóa Bí mật chưa sẵn sàng.");

  const assetByLesson = new Map((assets || []).map((asset) => [String(asset.lesson_id || ""), asset]));
  const mappedLessons = (lessons || []).map((lesson) => {
    const asset = assetByLesson.get(String(lesson.id));
    const source = String(asset?.stream_playback_url || lesson.embed_url || lesson.src || "");
    const provider = getVideoProviderInfo(source);
    return {
      id: String(lesson.id),
      sectionId: String(lesson.section_id),
      value: {
        id: String(lesson.id),
        title: String(lesson.title || ""),
        intro: String(lesson.intro || ""),
        duration: String(lesson.duration || ""),
        label: String(lesson.label || ""),
        important: Boolean(lesson.is_important),
        provider: provider.type,
        providerName: provider.provider,
        playbackUrl: provider.embed,
        thumbnailUrl: String(asset?.thumbnail_url || lesson.thumb || provider.thumb || ""),
      } satisfies WorkshopMaterialLesson,
    };
  });

  return {
    courseId: String(course.id),
    title: String(course.title || "Kho quà tặng Bí mật"),
    subtitle: String(course.subtitle || ""),
    description: String(course.description || ""),
    coverUrl: String(course.cover_url || ""),
    capturedAt: new Date().toISOString(),
    sections: (sections || []).map((section) => ({
      id: String(section.id),
      title: String(section.title || ""),
      description: String(section.description || ""),
      lessons: mappedLessons.filter((lesson) => lesson.sectionId === String(section.id)).map((lesson) => lesson.value),
    })).filter((section) => section.lessons.length > 0),
  };
}

async function findByRun(projectId: string, runKey: string) {
  const { data, error } = await adminClient().from("workshop_material_accesses").select("*")
    .eq("project_id", projectId).eq("run_key", runKey).eq("kind", "production").maybeSingle();
  if (error) throw error;
  return data ? rowToAccess(data as AccessRow) : null;
}

export async function ensureWorkshopMaterialAccess(input: Record<string, unknown>) {
  const projectId = required(input.projectId, "projectId");
  const runKey = required(input.runKey, "runKey");
  const idempotencyKey = required(input.idempotencyKey, "idempotencyKey");
  requiredInitialRevision(input.revision);
  assertAllowedWorkshopMaterialProject(projectId);
  const existing = await findByRun(projectId, runKey);
  const requestedShortId = String(input.shortId || "").trim();
  if (requestedShortId && !/^[1-9A-HJ-NP-Za-km-z]{12}$/.test(requestedShortId)) throw new Error("ID tài liệu hội thảo không hợp lệ.");
  if (existing) {
    if (requestedShortId && existing.shortId !== requestedShortId) throw new Error("Lần tổ chức đã có link tài liệu khác.");
    return existing;
  }
  const client = adminClient();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const shortId = requestedShortId || makeWorkshopMaterialShortId();
    const { data, error } = await client.from("workshop_material_accesses").insert({
      project_id: projectId,
      run_key: runKey,
      workshop_id: required(input.workshopId, "workshopId"),
      flow_id: required(input.flowId, "flowId"),
      cycle_date: input.cycleDate ? String(input.cycleDate) : null,
      short_id: shortId,
      course_id: TVT_FREE_GIFT_COURSE_ID,
      kind: "production",
      status: "pending",
      idempotency_key: idempotencyKey,
    }).select("*").single();
    if (!error && data) return rowToAccess(data as AccessRow);
    if (String(error?.code || "") !== "23505") throw error;
    const raced = await findByRun(projectId, runKey);
    if (raced) return raced;
  }
  throw new Error("Không tạo được ID tài liệu an toàn.");
}

export async function activateWorkshopMaterialAccess(input: Record<string, unknown>) {
  const projectId = required(input.projectId, "projectId");
  const runKey = required(input.runKey, "runKey");
  const idempotencyKey = required(input.idempotencyKey, "idempotencyKey");
  const sentAt = required(input.sentAt, "sentAt");
  const jobId = required(input.jobId, "jobId");
  assertAllowedWorkshopMaterialProject(projectId);
  const current = await findByRun(projectId, runKey);
  if (!current) throw new Error("Link tài liệu của lần tổ chức chưa được tạo.");
  if (current.status === "active" || current.status === "expired") return current;
  if (current.status === "revoked") throw new Error("Link tài liệu đã bị thu hồi.");
  if (Number(input.revision) !== current.revision) throw new Error("Revision link tài liệu đã thay đổi.");
  const manifest = await buildCourseManifest(current.courseId);
  const expiresAt = computeWorkshopMaterialExpiry(sentAt);
  const { data, error } = await adminClient().from("workshop_material_accesses").update({
    status: "active",
    manifest_json: manifest,
    activated_at: sentAt,
    expires_at: expiresAt,
    first_sent_job_id: jobId,
    activation_key: idempotencyKey,
    revision: current.revision + 1,
    updated_at: new Date().toISOString(),
  }).eq("project_id", projectId).eq("run_key", runKey).eq("kind", "production")
    .eq("status", "pending").eq("revision", current.revision).select("*").maybeSingle();
  if (error) throw error;
  if (data) return rowToAccess(data as AccessRow);
  const raced = await findByRun(projectId, runKey);
  if (!raced) throw new Error("Không tìm thấy link sau khi kích hoạt.");
  return raced;
}

export async function createWorkshopMaterialPreview(input: Record<string, unknown>) {
  const projectId = required(input.projectId, "projectId");
  const runKey = required(input.runKey, "runKey");
  const idempotencyKey = required(input.idempotencyKey, "idempotencyKey");
  requiredInitialRevision(input.revision);
  assertAllowedWorkshopMaterialProject(projectId);
  const client = adminClient();
  const { data: existing, error: existingError } = await client.from("workshop_material_accesses").select("*").eq("idempotency_key", idempotencyKey).maybeSingle();
  if (existingError) throw existingError;
  if (existing) return rowToAccess(existing as AccessRow);
  const activatedAt = new Date().toISOString();
  const manifest = await buildCourseManifest();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const { data, error } = await client.from("workshop_material_accesses").insert({
      project_id: projectId,
      run_key: `preview:${runKey}:${idempotencyKey}`,
      workshop_id: String(input.workshopId || ""),
      flow_id: String(input.flowId || ""),
      cycle_date: input.cycleDate ? String(input.cycleDate) : null,
      short_id: makeWorkshopMaterialShortId(),
      course_id: TVT_FREE_GIFT_COURSE_ID,
      kind: "preview",
      status: "active",
      manifest_json: manifest,
      activated_at: activatedAt,
      expires_at: computeWorkshopMaterialExpiry(activatedAt, true),
      idempotency_key: idempotencyKey,
    }).select("*").single();
    if (!error && data) return rowToAccess(data as AccessRow);
    if (String(error?.code || "") !== "23505") throw error;
  }
  throw new Error("Không tạo được link xem trước.");
}

export async function revokeWorkshopMaterialAccess(input: Record<string, unknown>) {
  const projectId = required(input.projectId, "projectId");
  const runKey = required(input.runKey, "runKey");
  const idempotencyKey = required(input.idempotencyKey, "idempotencyKey");
  assertAllowedWorkshopMaterialProject(projectId);
  const current = await findByRun(projectId, runKey);
  if (!current) throw new Error("Không tìm thấy link tài liệu.");
  if (current.status === "revoked") return current;
  if (Number(input.revision) !== current.revision) throw new Error("Revision link tài liệu đã thay đổi.");
  const { data, error } = await adminClient().from("workshop_material_accesses").update({
    status: "revoked",
    revoke_key: idempotencyKey,
    revision: current.revision + 1,
    updated_at: new Date().toISOString(),
  }).eq("project_id", projectId).eq("run_key", runKey).eq("kind", "production")
    .eq("revision", current.revision).select("*").single();
  if (error) throw error;
  return rowToAccess(data as AccessRow);
}

export async function getPublicWorkshopMaterial(shortId: string) {
  noStore();
  if (!/^[1-9A-HJ-NP-Za-km-z]{12}$/.test(shortId)) return null;
  const client = adminClient();
  const { data, error } = await client.from("workshop_material_accesses").select("*").eq("short_id", shortId).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const access = rowToAccess(data as AccessRow);
  if (access.status === "expired" && data.status === "active") {
    await client.from("workshop_material_accesses").update({ status: "expired", revision: access.revision + 1, updated_at: new Date().toISOString() })
      .eq("id", data.id).eq("status", "active").eq("revision", access.revision);
  }
  return access;
}
