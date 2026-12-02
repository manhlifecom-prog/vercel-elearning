import "../ai-workspace.css";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AppShell } from "@/components/AppShell";
import { ThayVinhAiWorkspace } from "@/components/ThayVinhAiWorkspace";
import { publicAccountUrl } from "@/lib/app-origin";
import { getMembershipAccess } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Thầy Vinh AI | Trợ giảng học tập",
  description: "Hỏi bài, luyện tập, nộp bài và nhận đánh giá thân thiện từ Thầy Vinh AI.",
};

export default async function ThayVinhAiPage() {
  const access = await getMembershipAccess();
  if (!access.user) redirect(publicAccountUrl({ mode: "login", reason: access.denialReason }));

  return (
    <AppShell user={access.user} workspace preferNavRail>
      <ThayVinhAiWorkspace studentName={access.user.name} initialGrade={access.user.currentGrade ?? null} />
    </AppShell>
  );
}
