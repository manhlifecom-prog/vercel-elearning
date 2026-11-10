import {canManageLearning} from "@/lib/learning-management-policy";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { membershipUrl } from "@/lib/app-origin";
import { AppShell } from "@/components/AppShell";
import TeachingAgentAdmin from "@/components/TeachingAgentAdmin";
import "./teaching-agent-admin.css";
export const metadata = {title: "Giáo viên AI và Kho đề | Quản trị Thầy Vinh"};

export default async function TeachingAgentsPage({searchParams}:{searchParams:Promise<{view?:string}>}) {
  const user = await getCurrentUser();
  if (!user) redirect(membershipUrl("/login"));
  if (!canManageLearning(user)) redirect(membershipUrl("/ai"));
  const q=await searchParams;
  const view=q.view==='documents'?'documents':q.view==='usage'?'usage':'settings';
  return (
    <AppShell user={user} administration={view==='settings'?'teachers':view}>
      <TeachingAgentAdmin key={view} initialTab={view} />
    </AppShell>
  );
}
