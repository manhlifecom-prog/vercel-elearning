import { redirect } from "next/navigation";
import { AdminConsole } from "@/components/AdminConsole";
import { AppShell } from "@/components/AppShell";
import { getCurrentUser } from "@/lib/auth";
import { getAdminData } from "@/lib/data";
import { membershipUrl } from "@/lib/app-origin";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect(membershipUrl("/login"));
  if (user.role !== "admin") redirect(membershipUrl("/courses"));
  const data = await getAdminData(user);

  return (
    <AppShell user={user}>
      <AdminConsole initialData={data} />
    </AppShell>
  );
}
