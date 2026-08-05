import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { publicAccountUrl } from "@/lib/app-origin";
import { defaultLearningUrl } from "@/lib/learning-routing";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reason?: string; mode?: string }> }) {
  const user = await getCurrentUser();
  if (user) redirect(defaultLearningUrl());
  const query = await searchParams;
  redirect(publicAccountUrl({
    mode: query.mode === "register" ? "register" : "login",
    reason: query.reason,
  }));
}
