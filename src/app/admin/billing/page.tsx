import "./billing.css";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { membershipUrl } from "@/lib/app-origin";
import { AppShell } from "@/components/AppShell";
import AiBillingPanel from "@/components/AiBillingPanel";
export const metadata = { title: "Ngân sách AI & Thanh toán | Thầy Vinh" };
export default async function AiBillingPage() {
  const user = await getCurrentUser();
  if (!user) redirect(membershipUrl("/login"));
  if (user.role !== "admin") redirect(membershipUrl("/admin"));
  return (
    <AppShell user={user} administration="billing">
      <AiBillingPanel />
    </AppShell>
  );
}
