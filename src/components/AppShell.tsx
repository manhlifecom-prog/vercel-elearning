import Link from "next/link";
import { BookOpen, LogOut, Settings } from "lucide-react";
import type { AppUser } from "@/lib/types";
import { logoutAction } from "@/app/actions";
import { SessionGuard } from "@/components/SessionGuard";

type Props = {
  user?: AppUser | null;
  children: React.ReactNode;
  compact?: boolean;
};

export function AppShell({ user, children, compact }: Props) {
  return (
    <div className="app-shell">
      {user?.role === "student" ? <SessionGuard /> : null}
      <div className="top-bar">Kho quà tặng Bí mật • Video và tài liệu miễn phí từ Thầy Vinh Toán</div>
      {!compact && user ? (
        <header className="header">
          <Link href="/courses" className="logo" aria-label="Thầy Vinh Toán">
            <span className="logo-mark">TV</span>
            <span>
              Thầy Vinh Toán
              <small>{user.email}</small>
            </span>
          </Link>
          <div className="header-actions">
            <Link className="btn secondary" href="/courses">
              <BookOpen size={16} />
              Kho Bí mật
            </Link>
            {user.role === "admin" ? (
              <Link className="btn secondary" href="/admin">
                <Settings size={16} />
                Quản trị
              </Link>
            ) : null}
            <form action={logoutAction}>
              <button className="btn" type="submit">
                <LogOut size={16} />
                Đăng xuất
              </button>
            </form>
          </div>
        </header>
      ) : null}
      {children}
    </div>
  );
}
