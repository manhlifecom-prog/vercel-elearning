import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { membershipUrl, publicAccountUrl } from "@/lib/app-origin";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reason?: string; mode?: string }> }) {
  const user = await getCurrentUser();
  if (user) redirect(membershipUrl("/courses"));
  const query = await searchParams;
  redirect(publicAccountUrl({
    mode: query.mode === "register" ? "register" : "login",
    reason: query.reason,
  }));
}
