import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { PlacementTestWorkspace } from "@/components/PlacementTestWorkspace";
import { getMembershipAccess } from "@/lib/auth";
import { publicAccountUrl } from "@/lib/app-origin";

export const metadata: Metadata = { title: "Bài kiểm tra Toán | Thầy Vinh Toán" };

export default async function TestsPage() {
  const access = await getMembershipAccess();
  if (!access.user) redirect(publicAccountUrl({ mode: "login", reason: access.denialReason }));
  return <AppShell user={access.user} workspace><PlacementTestWorkspace initialGrade={access.user.currentGrade} /></AppShell>;
}
