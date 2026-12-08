import "../../ai-workspace.css";
import { notFound } from "next/navigation";

import { AppShell } from "@/components/AppShell";
import { ThayVinhAiWorkspace } from "@/components/ThayVinhAiWorkspace";
import type { AppUser } from "@/lib/types";

export const dynamic = "force-dynamic";

// Chỉ để chụp giao diện ở máy dev: 404 trừ khi TVT_AI_UI_PREVIEW=1 và không chạy trên Vercel.
// Người dùng giả, không có dữ liệu học sinh thật; API vẫn là /hoc/api/ai thật (không đăng nhập thì lỗi 401).
export default function ThayVinhAiPreviewPage() {
  if (process.env.TVT_AI_UI_PREVIEW !== "1" || process.env.VERCEL) notFound();
  const user: AppUser = { id: "preview", email: "xem-truoc@example.test", name: "Học sinh mẫu", role: "manager", status: "active", currentGrade: 8 };
  return (
    <AppShell user={user} workspace>
      <ThayVinhAiWorkspace studentName={user.name} initialGrade={8} />
    </AppShell>
  );
}
