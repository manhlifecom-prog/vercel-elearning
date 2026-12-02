"use server";
import { assertLearningManager } from "@/lib/learning-management-policy";
import { randomUUID } from "node:crypto";
import { getCurrentUser } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { TVT_MEMBERSHIP_TENANT } from "@/lib/membership";
import type {
  TeachingAgent,
  PracticeDocument,
  AgentGrant,
} from "@/lib/teaching-agent-types";
import { DEFAULT_TUTOR_AGENT_ID } from "@/lib/default-tutor";
const BUCKET = "thay-vinh__ai-knowledge";
async function admin() {
  const user = await getCurrentUser();
  assertLearningManager(user);
  const db = createAdminSupabaseClient();
  if (!user || !db)
    throw new Error("Vui lòng đăng nhập bằng tài khoản quản trị.");
  return { user, db };
}
function text(value: FormDataEntryValue | null, max: number) {
  return String(value || "")
    .trim()
    .slice(0, max);
}
function limit(form: FormData, key: string, max: number) {
  const raw = text(form.get(key), 12);
  if (!raw) return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > max)
    throw new Error("Hạn mức phải là số nguyên dương hoặc để trống.");
  return n;
}
function integer(form: FormData, key: string, max: number, fallback: number) {
  const value = form.get(key);
  const n = value == null || value === "" ? fallback : Number(value);
  if (!Number.isInteger(n) || n < 0 || n > max)
    throw new Error("Thời gian hoặc số lần gia hạn không hợp lệ.");
  return n;
}
function uuid(value: string) {
  if (!/^[0-9a-f-]{36}$/i.test(value))
    throw new Error("Mã dữ liệu không hợp lệ.");
  return value;
}
function check(error: { message: string } | null) {
  if (error) {
    console.error("AI teaching admin:", error.message);
    throw new Error("Chưa lưu được dữ liệu. Vui lòng thử lại.");
  }
}
async function withAvatar(db: NonNullable<ReturnType<typeof createAdminSupabaseClient>>, agent: TeachingAgent) {
  const signed = agent.avatar_path ? await db.storage.from(BUCKET).createSignedUrl(agent.avatar_path, 3600) : null;
  return { ...agent, avatar_url: signed?.data?.signedUrl || null };
}
export async function listTeachingAgents() {
  const { db } = await admin();
  const { data, error } = await db
    .from("ai_teaching_agents")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);
  check(error);
  const rows = (data || []) as TeachingAgent[];
  rows.sort((a,b) => Number(b.id === DEFAULT_TUTOR_AGENT_ID) - Number(a.id === DEFAULT_TUTOR_AGENT_ID));
  return Promise.all(rows.map(agent => withAvatar(db, agent)));
}
export async function saveTeachingAgent(form: FormData) {
  const { user, db } = await admin();
  const name = text(form.get("name"), 120);
  if (!name) throw new Error("Cần nhập tên giáo án.");
  const cycle = text(form.get("cycle"), 10),
    status = text(form.get("status"), 15);
  if (
    !["minute", "hour", "day", "week", "month", "year"].includes(cycle) ||
    !["draft", "published", "archived"].includes(status)
  )
    throw new Error("Cấu hình chu kỳ hoặc trạng thái không hợp lệ.");
  const courseIds = [
    ...new Set(
      form
        .getAll("required_course_ids")
        .flatMap((v) => String(v).split(/[\s,]+/))
        .filter(Boolean),
    ),
  ];
  if (courseIds.length) {
    const courses = await db
      .from("elearning_courses")
      .select("id")
      .eq("tenant_key", TVT_MEMBERSHIP_TENANT)
      .in("id", courseIds);
    check(courses.error);
    if (courses.data?.length !== courseIds.length)
      throw new Error("Có khóa học không thuộc khu học của thầy Vinh.");
  }
  const instructions = text(form.get("instructions"), 20000);
  if (status === "published" && !instructions)
    throw new Error("Cần nhập bộ chỉ dẫn riêng trước khi mở giáo án.");
  let folderId = text(form.get("material_folder_id"), 36) || null;
  const newFolder = text(form.get("new_folder_name"), 180);
  if (newFolder) {
    const f = await db
      .from("ai_material_folders")
      .insert({ name: newFolder, created_by: user.id })
      .select("id")
      .single();
    check(f.error);
    if (!f.data) throw new Error("Chưa tạo được folder.");
    folderId = f.data.id;
  } else if (folderId) {
    const f = await db
      .from("ai_material_folders")
      .select("id")
      .eq("id", uuid(folderId))
      .maybeSingle();
    check(f.error);
    if (!f.data) throw new Error("Không tìm thấy kho tài liệu.");
  }
  const id = text(form.get("id"), 36);
  let avatarPath: string | null = null;
  if (id) {
    const old = await db
      .from("ai_teaching_agents")
      .select("avatar_path")
      .eq("id", uuid(id))
      .single();
    check(old.error);
    if (!old.data) throw new Error("Không tìm thấy giáo án.");
    avatarPath = old.data.avatar_path;
  }
  const avatar = form.get("avatar");
  if (avatar instanceof File && avatar.size) {
    if (
      avatar.size > 1024 * 1024 ||
      !["image/png", "image/jpeg", "image/webp"].includes(avatar.type)
    )
      throw new Error("Ảnh đại diện cần là PNG, JPG hoặc WEBP, tối đa 1 MB.");
    const b = new Uint8Array(await avatar.arrayBuffer());
    const valid =
      avatar.type === "image/png"
        ? b[0] === 137 && b[1] === 80
        : avatar.type === "image/jpeg"
          ? b[0] === 255 && b[1] === 216
          : Buffer.from(b.slice(0, 4)).toString() === "RIFF" &&
            Buffer.from(b.slice(8, 12)).toString() === "WEBP";
    if (!valid) throw new Error("Tệp ảnh đại diện không đúng định dạng.");
    avatarPath = `teaching-agent-avatars/${randomUUID()}.${avatar.type.split("/")[1]}`;
    const a = await db.storage
      .from(BUCKET)
      .upload(avatarPath, b, { contentType: avatar.type });
    check(a.error);
  }
  const row = {
    avatar_path: avatarPath,
    material_folder_id: folderId,
    cycle_enabled: form.get("cycle_enabled") === "on",
    conversation_enabled: form.get("conversation_enabled") === "on",
    away_enabled: form.get("away_enabled") === "on",
    thinking_enabled: form.get("thinking_enabled") === "on",
    practice_enabled: form.get("practice_enabled") === "on",
    reset_minute: 0,
    reset_weekday: Math.max(1, integer(form, "reset_weekday", 7, 1)),
    reset_monthday: Math.max(1, integer(form, "reset_monthday", 31, 1)),
    reset_month: Math.max(1, integer(form, "reset_month", 12, 1)),
    quota_display_text: "Lượt hỏi còn lại: {number}",
    cycle_exhausted_text: text(form.get("cycle_exhausted_text"), 2000),
    conversation_exhausted_text: text(
      form.get("conversation_exhausted_text"),
      2000,
    ),
    thinking_expired_text: text(form.get("thinking_expired_text"), 2000),
    away_warning_seconds: integer(form, "away_warning_seconds", 3600, 0),
    away_warning_text: text(form.get("away_warning_text"), 1000),
    practice_seconds: integer(form, "practice_seconds", 14400, 600),
    thinking_seconds: integer(form, "thinking_seconds", 3600, 0),
    extension_seconds: Math.max(
      5,
      integer(form, "extension_seconds", 3600, 30),
    ),
    max_extensions: integer(form, "max_extensions", 100, 3),
    name,
    description: text(form.get("description"), 2000),
    greeting: text(form.get("greeting"), 2000),
    instructions,
    status,
    free_access: form.get("free_access") === "on",
    required_course_ids: courseIds,
    normal_limit: limit(form, "normal_limit", 100000),
    pro_limit: limit(form, "pro_limit", 100000),
    conversation_limit: limit(form, "conversation_limit", 10000),
    off_topic_limit: limit(form, "off_topic_limit", 100),
    cycle,
    reset_hour: 0,
    allow_general_knowledge: form.get("allow_general_knowledge") === "on",
    updated_at: new Date().toISOString(),
  };
  // The built-in tutor retains its adaptive flow and unrestricted access.
  // Only identity and the supplemental prompt are configurable here.
  const savedRow = id === DEFAULT_TUTOR_AGENT_ID ? {
    avatar_path: avatarPath, name, description: row.description, greeting: row.greeting,
    instructions, updated_at: row.updated_at,
  } : row;
  const q = id
    ? db.from("ai_teaching_agents").update(savedRow).eq("id", uuid(id))
    : db.from("ai_teaching_agents").insert({ ...row, created_by: user.id });
  const { data, error } = await q.select("*").single();
  check(error);
  return withAvatar(db, data as TeachingAgent);
}
async function folderFor(
  db: NonNullable<ReturnType<typeof createAdminSupabaseClient>>,
  agentId: string,
) {
  const result = await db
    .from("ai_teaching_agents")
    .select("material_folder_id")
    .eq("id", uuid(agentId))
    .single();
  check(result.error);
  if (!result.data) throw new Error("Không tìm thấy giáo án.");
  return result.data.material_folder_id as string | null;
}
export async function listPracticeDocuments(agentId: string) {
  const { db } = await admin();
  const folderId = await folderFor(db, agentId);
  let q = db
    .from("ai_practice_documents")
    .select(
      "id,agent_id,folder_id,title,grade,status,kind,mime_type,storage_path",
    );
  q = folderId ? q.eq("folder_id", folderId) : q.eq("agent_id", agentId);
  const { data, error } = await q
    .order("created_at", { ascending: false })
    .limit(300);
  check(error);
  return (data || []) as PracticeDocument[];
}
export async function getPracticeDocument(agentId: string, id: string) {
  const { db } = await admin();
  const folderId = await folderFor(db, agentId);
  let q = db.from("ai_practice_documents").select("*").eq("id", uuid(id));
  q = folderId ? q.eq("folder_id", folderId) : q.eq("agent_id", agentId);
  const { data, error } = await q.single();
  check(error);
  let fileUrl: string | null = null;
  if(data?.storage_path && String(data.storage_path).startsWith(`teaching-agents/${data.agent_id}/`)){
    const signed=await db.storage.from(BUCKET).createSignedUrl(String(data.storage_path),300);
    check(signed.error);fileUrl=signed.data?.signedUrl||null;
  }
  return {...data,fileUrl} as PracticeDocument;
}
// Issue a path-scoped upload URL only after checking the manager and teacher.
export async function preparePracticeUpload(agentId: string, mime: string) {
  const { db } = await admin();
  await folderFor(db, uuid(agentId));
  const extensions: Record<string, string> = {
    "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpeg", "image/webp": "webp",
  };
  const ext = extensions[mime];
  if (!ext) throw new Error("Chỉ nhận PDF, PNG, JPG hoặc WEBP.");
  const path = `teaching-agents/${agentId}/${randomUUID()}.${ext}`;
  const { data, error } = await db.storage.from(BUCKET).createSignedUploadUrl(path);
  check(error);
  if (!data) throw new Error("Chưa tạo được lượt tải tệp. Vui lòng thử lại.");
  return { path, signedUrl: data.signedUrl };
}

export async function savePracticeDocument(form: FormData) {
  const { db } = await admin();
  const agentId = uuid(text(form.get("agent_id"), 36));
  const title = text(form.get("title"), 180),
    content = text(form.get("content"), 40000),
    status = text(form.get("status"), 15);
  const grade = Number(form.get("grade")) || null;
  if (
    !title ||
    !["draft", "published", "archived"].includes(status) ||
    (grade !== null && (!Number.isInteger(grade) || grade < 1 || grade > 12))
  )
    throw new Error("Tên đề, khối lớp hoặc trạng thái không hợp lệ.");
  const folderId = await folderFor(db, agentId);
  const id = text(form.get("id"), 36);
  let existing: PracticeDocument | null = null;
  if (id) {
    let query = db.from("ai_practice_documents").select("*").eq("id", uuid(id));
    query = folderId
      ? query.eq("folder_id", folderId)
      : query.eq("agent_id", agentId);
    const q = await query.single();
    check(q.error);
    existing = q.data as PracticeDocument;
  }
  const kind = text(form.get("kind"), 15) || "exam";
  if (!["exam", "reference"].includes(kind))
    throw new Error("Loại học liệu không hợp lệ.");
  if (kind === "reference" && !content)
    throw new Error("Học liệu tham khảo cần có nội dung văn bản để tìm kiếm.");
  const file = form.get("file");
  let storagePath = existing?.storage_path || null,
    mime = existing?.mime_type || null;
  if (file instanceof File && file.size) {
    if (
      !["application/pdf", "image/png", "image/jpeg", "image/webp"].includes(
        file.type,
      )
    )
      throw new Error("Chỉ nhận PDF, PNG, JPG hoặc WEBP.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const valid =
      file.type === "application/pdf"
        ? Buffer.from(bytes.slice(0, 5)).toString() === "%PDF-"
        : file.type === "image/png"
          ? bytes[0] === 137 &&
            bytes[1] === 80 &&
            bytes[2] === 78 &&
            bytes[3] === 71
          : file.type === "image/jpeg"
            ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
            : Buffer.from(bytes.slice(0, 4)).toString() === "RIFF" &&
              Buffer.from(bytes.slice(8, 12)).toString() === "WEBP";
    if (!valid)
      throw new Error("Định dạng thật của tệp không đúng với loại đã chọn.");
    const ext =
      file.type === "application/pdf" ? "pdf" : file.type.split("/")[1];
    storagePath = `teaching-agents/${existing?.agent_id || agentId}/${randomUUID()}.${ext}`;
    const upload = await db.storage
      .from(BUCKET)
      .upload(storagePath, bytes, { contentType: file.type, upsert: false });
    check(upload.error);
    mime = file.type;
  }
  const uploadedPath = text(form.get("uploaded_path"), 250);
  if (uploadedPath) {
    const owner = existing?.agent_id || agentId;
    if (uploadedPath !== `teaching-agents/${owner}/${uploadedPath.split("/").at(-1)}` ||
        !/^[0-9a-f-]{36}\.(pdf|png|jpeg|webp)$/i.test(uploadedPath.split("/").at(-1) || ""))
      throw new Error("Tệp không thuộc giáo viên đang chọn.");
    const info = await db.storage.from(BUCKET).info(uploadedPath);
    check(info.error);
    const signed = await db.storage.from(BUCKET).createSignedUrl(uploadedPath, 60);
    check(signed.error);
    if (!signed.data) throw new Error("Chưa tìm thấy tệp đã tải.");
    const response = await fetch(signed.data.signedUrl, { headers: { Range: "bytes=0-11" } });
    if (!response.ok || response.status !== 206) {
      await response.body?.cancel();
      throw new Error("Chưa kiểm tra được tệp đã tải. Vui lòng thử lại.");
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    const ext = uploadedPath.split(".").at(-1);
    const valid = ext === "pdf" ? Buffer.from(bytes.slice(0, 5)).toString() === "%PDF-"
      : ext === "png" ? bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71
      : ext === "jpeg" ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
      : Buffer.from(bytes.slice(0, 4)).toString() === "RIFF" && Buffer.from(bytes.slice(8, 12)).toString() === "WEBP";
    if (!valid) throw new Error("Định dạng thật của tệp không đúng với loại đã chọn.");
    storagePath = uploadedPath;
    mime = ext === "pdf" ? "application/pdf" : `image/${ext}`;
  }
  if (!content && !storagePath)
    throw new Error("Cần nhập nội dung đề hoặc tải tệp.");

  const row = {
    kind,
    agent_id: existing?.agent_id || agentId,
    folder_id: folderId,
    title,
    content,
    grade,
    status,
    storage_path: storagePath,
    mime_type: mime,
    updated_at: new Date().toISOString(),
  };
  const q = id
    ? db
        .from("ai_practice_documents")
        .update(row)
        .eq("id", id)
        .eq("agent_id", existing?.agent_id || agentId)
    : db.from("ai_practice_documents").insert(row);
  const saved = await q.select("*").single();
  if (saved.error) {
    if (storagePath && storagePath !== existing?.storage_path)
      await db.storage.from(BUCKET).remove([storagePath]);
    check(saved.error);
  }
  return saved.data as PracticeDocument;
}
export async function listAgentGrants(agentId: string) {
  const { db } = await admin();
  const result = await db
    .from("ai_agent_grants")
    .select("user_id,tier,active,expires_at")
    .eq("agent_id", uuid(agentId))
    .limit(200);
  check(result.error);
  const grants = (result.data || []) as AgentGrant[];
  if (!grants.length) return grants;
  const members = await db
    .from("elearning_profiles")
    .select("id,email,full_name")
    .eq("tenant_key", TVT_MEMBERSHIP_TENANT)
    .in(
      "id",
      grants.map((g) => g.user_id),
    );
  check(members.error);
  return grants.map((g) => ({
    ...g,
    email: members.data?.find((m) => m.id === g.user_id)?.email,
    name: members.data?.find((m) => m.id === g.user_id)?.full_name,
  }));
}
export async function saveAgentGrant(form: FormData) {
  const { db } = await admin();
  const agentId = uuid(text(form.get("agent_id"), 36)),
    email = text(form.get("email"), 254).toLowerCase(),
    tier = text(form.get("tier"), 10),
    expiry = text(form.get("expires_at"), 20);
  if (!["standard", "pro"].includes(tier) || !email)
    throw new Error("Cần nhập email và loại tài khoản.");
  const member = await db
    .from("elearning_profiles")
    .select("id")
    .eq("tenant_key", TVT_MEMBERSHIP_TENANT)
    .eq("email", email)
    .eq("status", "active")
    .maybeSingle();
  check(member.error);
  if (!member.data)
    throw new Error("Email chưa có tài khoản học đang hoạt động.");
  const expiresAt = expiry ? new Date(`${expiry}T23:59:59+07:00`) : null;
  if (expiresAt && Number.isNaN(expiresAt.getTime()))
    throw new Error("Ngày hết hạn không hợp lệ.");
  const saved = await db.from("ai_agent_grants").upsert({
    agent_id: agentId,
    user_id: member.data.id,
    tier,
    active: form.get("active") === "on",
    expires_at: expiresAt?.toISOString() || null,
    updated_at: new Date().toISOString(),
  });
  check(saved.error);
}
export async function loadAgentUsage(agentId: string) {
  const { db } = await admin();
  const { data, error } = await db
    .from("ai_agent_requests")
    .select("state,input_tokens,output_tokens,created_at")
    .eq("agent_id", uuid(agentId))
    .gte("created_at", new Date(Date.now() - 30 * 86400000).toISOString())
    .order("created_at", { ascending: false })
    .limit(5000);
  check(error);
  const rows = data || [];
  return {
    requests: rows.length,
    completed: rows.filter((r) => r.state === "completed").length,
    offTopic: rows.filter((r) => r.state === "off_topic").length,
    inputTokens: rows.reduce((n, r) => n + r.input_tokens, 0),
    outputTokens: rows.reduce((n, r) => n + r.output_tokens, 0),
    truncated: rows.length === 5000,
  };
}

export async function listTeachingCourses() {
  const { db } = await admin();
  const { data, error } = await db
    .from("elearning_courses")
    .select("id,title")
    .eq("tenant_key", TVT_MEMBERSHIP_TENANT)
    .eq("status", "active")
    .order("title")
    .limit(200);
  check(error);
  return (data || []) as Array<{ id: string; title: string }>;
}

export async function listMaterialFolders() {
  const { db } = await admin();
  const { data, error } = await db
    .from("ai_material_folders")
    .select("id,name")
    .order("name")
    .limit(300);
  check(error);
  return (data || []) as Array<{ id: string; name: string }>;
}

export async function loadTeacherTokenTotals(period: 'all' | '30d' = 'all'): Promise<Array<{id:string;name:string;requests:number;inputTokens:number;outputTokens:number;totalTokens:number}>> {
  const {db} = await admin();
  const {data,error}=await db.rpc('ai_teacher_usage_totals',{p_since:period==='30d'?new Date(Date.now()-30*86400000).toISOString():null});
  check(error);
  const rows=(data || []) as Array<Record<string,unknown>>;
  const defaultName=rows.find(r=>r.agent_id===DEFAULT_TUTOR_AGENT_ID)?.teacher_name || "Thầy Vinh AI";
  return rows.filter(r=>r.agent_id!==DEFAULT_TUTOR_AGENT_ID).map(r=>({id:String(r.agent_id),name:String(r.agent_id==null?defaultName:r.teacher_name),requests:Number(r.requests),inputTokens:Number(r.input_tokens),outputTokens:Number(r.output_tokens),totalTokens:Number(r.total_tokens)}));
}

export async function setPracticeDocumentStatus(agentId:string,id:string,status:'published'|'archived'){
 const {db}=await admin();
 if(!['published','archived'].includes(status))throw new Error('Trạng thái không hợp lệ.');
 const folderId=await folderFor(db,uuid(agentId));
 let q=db.from('ai_practice_documents').update({status,updated_at:new Date().toISOString()}).eq('id',uuid(id));
 q=folderId?q.eq('folder_id',folderId):q.eq('agent_id',agentId);
 const {data,error}=await q.select('*').single();check(error);return data as PracticeDocument;
}
