import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { freeGiftLearningUrl, publicAccountUrl } from "@/lib/app-origin";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reason?: string; mode?: string }> }) {
  const user = await getCurrentUser();
  if (user) redirect(freeGiftLearningUrl());
  const query = await searchParams;
  redirect(publicAccountUrl({
    mode: query.mode === "register" ? "register" : "login",
    reason: query.reason,
  }));
}
