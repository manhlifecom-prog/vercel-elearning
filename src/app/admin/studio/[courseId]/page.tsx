import {canManageLearning} from "@/lib/learning-management-policy";
import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { CourseStudio } from "@/components/CourseStudio";
import { getCurrentUser } from "@/lib/auth";
import { adminListCourseVideos, getCourseDetail } from "@/lib/data";
import { membershipUrl } from "@/lib/app-origin";

export default async function CourseStudioPage({ params }: { params: Promise<{ courseId: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect(membershipUrl("/login"));
  if (!canManageLearning(user)) redirect(membershipUrl("/courses"));

  const { courseId } = await params;
  const [course, videos] = await Promise.all([
    getCourseDetail(user, courseId),
    adminListCourseVideos(user, courseId, "", 160, 0),
  ]);

  if (!course) notFound();

  return (
    <AppShell user={user} administration="content">
      <CourseStudio initialCourse={course} initialAssets={videos.videoAssets || []} user={user} />
    </AppShell>
  );
}
