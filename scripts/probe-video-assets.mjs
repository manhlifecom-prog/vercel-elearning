const base = String(process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || "");
if (!base || !key) throw new Error("Production Supabase environment is unavailable");
const headers = { apikey: key, Authorization: `Bearer ${key}` };
async function query(path) {
  const response = await fetch(`${base}/rest/v1/${path}`, { headers });
  const body = await response.json();
  if (!response.ok) throw new Error(`Supabase ${response.status}`);
  return body;
}
const courses = await query("elearning_courses?select=id,title,status,access_model,tenant_key&tenant_key=eq.thay-vinh-toan&access_model=eq.paid_entitlement&status=eq.active");
const videoCourses = courses.filter((course) => course.id !== "tvt-vip-3-zoom-replays-video-12m");
const lessons = videoCourses.length
  ? await query(`elearning_lessons?select=id,course_id,status,src,embed_url&course_id=in.(${videoCourses.map((course) => encodeURIComponent(course.id)).join(",")})&status=eq.active`)
  : [];
const usableLessons = lessons.filter((lesson) => String(lesson.src || lesson.embed_url || "").trim());
console.log(JSON.stringify({
  ready: videoCourses.length > 0 && usableLessons.length > 0,
  courses: videoCourses.map((course) => ({ id: course.id, title: course.title, status: course.status })),
  activeLessonCount: lessons.length,
  usableLessonCount: usableLessons.length,
  lessonsByCourse: Object.fromEntries(videoCourses.map((course) => [
    course.id,
    usableLessons.filter((lesson) => lesson.course_id === course.id).length,
  ])),
}, null, 2));
