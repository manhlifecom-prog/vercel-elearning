import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { LearningPlayer } from "@/components/LearningPlayer";
import { getCurrentUser } from "@/lib/auth";
import { getCourseDetail, getDashboard, getLessonFavoriteState } from "@/lib/data";
import { learningLoginUrl, learningPath } from "@/lib/learning-routing";

export default async function LearnPage({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string }>;
  searchParams: Promise<{ lesson?: string | string[] }>;
}) {
  const { courseId } = await params;
  const query = await searchParams;
  const requestedLesson = Array.isArray(query.lesson) ? query.lesson[0] : query.lesson || "";
  const user = await getCurrentUser();
  if (!user) redirect(learningLoginUrl(learningPath(courseId, requestedLesson)));
  const [course, courses, favorites] = await Promise.all([
    getCourseDetail(user, courseId),
    getDashboard(user),
    getLessonFavoriteState(user, courseId),
  ]);
  if (!course) notFound();

  return (
    <AppShell user={user}>
      <LearningPlayer key={course.id} course={course} courses={courses} favorites={favorites} initialLessonId={requestedLesson} user={user} />
    </AppShell>
  );
}
