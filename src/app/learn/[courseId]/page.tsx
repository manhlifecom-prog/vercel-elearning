import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { LearningPlayer } from "@/components/LearningPlayer";
import { getMembershipAccess } from "@/lib/auth";
import { getCourseDetail } from "@/lib/data";
import { publicAccountUrl } from "@/lib/app-origin";

export default async function LearnPage({ params }: { params: Promise<{ courseId: string }> }) {
  const access = await getMembershipAccess();
  if (!access.user) redirect(publicAccountUrl({ mode: "login", reason: access.denialReason }));
  const user = access.user;
  const { courseId } = await params;
  const course = await getCourseDetail(user, courseId);
  if (!course) notFound();

  return (
    <AppShell user={user} workspace>
      <LearningPlayer course={course} user={user} />
    </AppShell>
  );
}
