import {canManageLearning} from "@/lib/learning-management-policy";
import { redirect } from "next/navigation";
import { AdminConsole } from "@/components/AdminConsole";
import { AppShell } from "@/components/AppShell";
import { getCurrentUser } from "@/lib/auth";
import { getAdminData } from "@/lib/data";
import { membershipUrl } from "@/lib/app-origin";

export const metadata = {title: "Quản trị khu học | Thầy Vinh Toán"};

export default async function AdminPage({searchParams}:{searchParams:Promise<{tab?:string}>}) {
  const user = await getCurrentUser();
  if (!user) redirect(membershipUrl("/login"));
  if (!canManageLearning(user)) redirect(membershipUrl("/courses"));
  const q=await searchParams;
  const selectedTab=['members','courses','content','enrollments','staff'].includes(q.tab||'')?q.tab!:'members';
  if(selectedTab==='staff' && user.role!=='admin')redirect(membershipUrl('/admin?tab=members'));
  const data = await getAdminData(user);

  return (
    <AppShell user={user} administration={selectedTab}>
      <AdminConsole key={selectedTab} initialData={data} initialTab={selectedTab as "members"|"courses"|"content"|"enrollments"|"staff"} canManageStaff={user.role==='admin'} />
    </AppShell>
  );
}
