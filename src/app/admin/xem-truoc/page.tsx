import "../ai/teaching-agent-admin.css";
import { notFound } from "next/navigation";

import { AppShell } from "@/components/AppShell";
import TeachingAgentAdmin from "@/components/TeachingAgentAdmin";
import { DEFAULT_TUTOR_AGENT_ID } from "@/lib/default-tutor";
import type { TeachingAgent } from "@/lib/teaching-agent-types";
import type { AppUser } from "@/lib/types";

export const dynamic = "force-dynamic";

// Chỉ để chụp giao diện quản trị ở máy dev: 404 trừ khi TVT_AI_UI_PREVIEW=1 và không chạy trên Vercel.
// Toàn bộ là dữ liệu giả, không có học sinh thật.
const base: Omit<TeachingAgent, "id" | "name" | "description" | "greeting" | "status"> = {
  free_access: true, required_course_ids: [], normal_limit: 30, pro_limit: 120, cycle: "day",
  reset_hour: 0, reset_minute: 0, reset_weekday: 1, reset_monthday: 1, reset_month: 1, cycle_enabled: true,
  conversation_enabled: true, away_enabled: false, thinking_enabled: true, practice_enabled: true, practice_seconds: 900,
  quota_display_text: "", cycle_exhausted_text: "", conversation_exhausted_text: "", thinking_expired_text: "",
  material_folder_id: null, conversation_limit: 40, off_topic_limit: 3, away_warning_seconds: 120, away_warning_text: "",
  thinking_seconds: 60, extension_seconds: 30, max_extensions: 2, allow_general_knowledge: false,
};

export default function AdminPreviewPage() {
  if (process.env.TVT_AI_UI_PREVIEW !== "1" || process.env.VERCEL) notFound();
  const user: AppUser = { id: "preview-admin", email: "quan-tri@example.test", name: "Quản trị mẫu", role: "admin", status: "active" };
  const agents: TeachingAgent[] = [
    { ...base, id: DEFAULT_TUTOR_AGENT_ID, name: "Thầy Vinh AI", description: "Trợ giảng Toán 6–9, gợi mở từng bước.", greeting: "Chào con, hôm nay con muốn hiểu bài nào?", status: "published" },
    { ...base, id: "00000000-0000-4000-8000-000000000002", name: "Luyện đề vào 10", description: "Giao đề và chấm theo mức con làm được.", greeting: "", status: "draft" },
    { ...base, id: "00000000-0000-4000-8000-000000000003", name: "Hình học lớp 8", description: "Tứ giác, tam giác đồng dạng.", greeting: "", status: "published" },
  ];
  return (
    <AppShell user={user} administration="teachers">
      <TeachingAgentAdmin preview={{ agents, courses: [{ id: "course_grade_8", title: "Toán 8" }], folders: [{ id: "f1", name: "Đề mẫu" }] }} />
    </AppShell>
  );
}
