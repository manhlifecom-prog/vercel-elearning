import { redirect } from "next/navigation";
import { publicAccountUrl } from "@/lib/app-origin";

export default async function AccountCompatibilityPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; auth?: string }>;
}) {
  const query = await searchParams;
  redirect(publicAccountUrl({
    mode: query.mode === "register" ? "register" : "login",
    reason: query.auth,
  }));
}
