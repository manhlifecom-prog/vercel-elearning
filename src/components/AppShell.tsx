import AdminNavigation from "./AdminNavigation";
import Link from "next/link";
import { ChevronDown, LogOut } from "lucide-react";
import type { AppUser } from "@/lib/types";
import { logoutAction } from "@/app/actions";
import { SessionGuard } from "@/components/SessionGuard";
import { WorkspaceNav } from "@/components/WorkspaceNav";

type Props = {
  user?: AppUser | null;
  children: React.ReactNode;
  compact?: boolean;
  workspace?: boolean;
  administration?: string;
};

export async function AppShell({ user, children, compact, workspace, administration }: Props) {
  const isStudentWorkspace = !compact && Boolean(user && workspace);

  const isStaff = user?.role === "admin" || user?.role === "manager";

  return (
    <div className={`app-shell tva-shell${administration ? " administration-shell" : ""}${isStudentWorkspace ? " tva-shell-workspace" : ""}`}>
      {user?.role === "student" ? <SessionGuard /> : null}
      {!compact && user ? (
        <header className="tva-header">
          <Link prefetch={false} href="/ai" className="tva-brand" aria-label="Thầy Vinh AI">
            <span className="tva-brand-mark" aria-hidden="true">V</span>
            <span className="tva-brand-name">Thầy Vinh <em>AI</em></span>
          </Link>
          <WorkspaceNav isStaff={isStaff} />
          <details className="user-menu tva-user">
            <summary aria-label="Tài khoản">
              <span className="user-avatar">{(user.name || user.email).slice(0, 1).toUpperCase()}</span>
              <span className="user-copy">
                <span className="tva-user-name">{user.name || "Học viên"}</span>
                <small>{user.role === "admin" ? "Quản trị" : user.role === "manager" ? "Quản lý" : user.currentGrade ? `Lớp ${user.currentGrade}` : user.email}</small>
              </span>
              <ChevronDown size={16} aria-hidden="true" />
            </summary>
            <div className="user-menu-popover">
              <span>{user.email}</span>
              <Link prefetch={false} href="/profile">Tài khoản</Link>
              <form action={logoutAction}>
                <button type="submit"><LogOut size={15} /> Đăng xuất</button>
              </form>
            </div>
          </details>
        </header>
      ) : null}
      {administration && user ? <div className="management-workspace"><AdminNavigation section={administration} role={user.role}/><div className="management-content">{children}</div></div> : isStudentWorkspace ? (
        <div className="tva-main">{children}</div>
      ) : children}
    </div>
  );
}
