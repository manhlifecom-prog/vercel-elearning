import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "@/components/LoginForm";
import { freeGiftLearningUrl } from "@/lib/app-origin";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reason?: string; mode?: string }> }) {
  const user = await getCurrentUser();
  if (user) redirect(freeGiftLearningUrl());
  const query = await searchParams;
  return (
    <main className="login-wrap">
      <LoginForm mode={query.mode === "register" ? "register" : "login"} />
    </main>
  );
}
