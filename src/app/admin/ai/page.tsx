import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { membershipUrl } from "@/lib/app-origin";
import { AppShell } from "@/components/AppShell";
import TeachingAgentAdmin from "@/components/TeachingAgentAdmin";
import "./teaching-agent-admin.css";
export default async function TeachingAgentsPage() {
  const user = await getCurrentUser();
  if (!user) redirect(membershipUrl("/login"));
  if (user.role !== "admin") redirect(membershipUrl("/ai"));
  return (
    <AppShell user={user}>
      <TeachingAgentAdmin />
    </AppShell>
  );
}
