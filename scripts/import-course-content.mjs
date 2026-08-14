import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) throw new Error("Thiếu biến môi trường Supabase.");

const payload = JSON.parse(await readFile("supabase/course-import-data.json", "utf8"));
const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function upsertBatches(table, rows, batchSize = 200) {
  for (let index = 0; index < rows.length; index += batchSize) {
    const batch = rows.slice(index, index + batchSize);
    const { error } = await supabase.from(table).upsert(batch, { onConflict: "id" });
    if (error) throw new Error(`${table}: ${error.message}`);
  }
}

async function deleteStaleRows(table, courseId, expectedIds, batchSize = 200) {
  const { data, error } = await supabase.from(table).select("id").eq("course_id", courseId);
  if (error) throw new Error(`${table}: ${error.message}`);
  const expected = new Set(expectedIds);
  const staleIds = (data || []).map((row) => row.id).filter((id) => !expected.has(id));
  for (let index = 0; index < staleIds.length; index += batchSize) {
    const batch = staleIds.slice(index, index + batchSize);
    const { error: deleteError } = await supabase.from(table).delete().in("id", batch);
    if (deleteError) throw new Error(`${table}: ${deleteError.message}`);
  }
}

const courseRows = [];
const sectionRows = [];
const lessonRows = [];

for (const entry of payload.courses) {
  const course = entry.course;
  courseRows.push({
    id: course.id,
    title: course.title,
    subtitle: course.subtitle,
    description: course.description,
    cover_url: course.coverUrl,
    status: course.status,
    sort_order: course.sortOrder,
    updated_at: new Date().toISOString(),
  });

  const sectionByTitle = new Map();
  for (const section of entry.sections) {
    sectionByTitle.set(section.title, section.id);
    sectionRows.push({
      id: section.id,
      course_id: course.id,
      title: section.title,
      description: section.description,
      status: section.status,
      sort_order: section.sortOrder,
      total_duration: section.totalDuration,
      updated_at: new Date().toISOString(),
    });
  }

  for (const lesson of entry.lessons) {
    const sectionId = sectionByTitle.get(lesson.sectionTitle);
    if (!sectionId) throw new Error(`Không tìm thấy phần học cho ${lesson.id}`);
    lessonRows.push({
      id: lesson.id,
      section_id: sectionId,
      course_id: course.id,
      title: lesson.title,
      duration: "",
      label: lesson.label,
      src: lesson.src,
      thumb: "",
      register_url: "",
      intro: lesson.intro,
      is_important: false,
      status: "active",
      sort_order: lesson.sortOrder,
      provider_type: "",
      embed_url: "",
      download_enabled: false,
      updated_at: new Date().toISOString(),
    });
  }
}

await upsertBatches("elearning_courses", courseRows);
await upsertBatches("elearning_sections", sectionRows);
await upsertBatches("elearning_lessons", lessonRows);

for (const course of courseRows) {
  await deleteStaleRows("elearning_lessons", course.id, lessonRows.filter((row) => row.course_id === course.id).map((row) => row.id));
  await deleteStaleRows("elearning_sections", course.id, sectionRows.filter((row) => row.course_id === course.id).map((row) => row.id));
}

console.log(JSON.stringify({
  courses: courseRows.length,
  sections: sectionRows.length,
  lessons: lessonRows.length,
}, null, 2));
