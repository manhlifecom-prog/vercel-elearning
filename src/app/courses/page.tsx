import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { defaultLearningUrl, learningLoginUrl, learningPath } from "@/lib/learning-routing";

export default async function CoursesPage() {
  const user = await getCurrentUser();
  if (!user) redirect(learningLoginUrl(learningPath()));
  redirect(defaultLearningUrl());
}
