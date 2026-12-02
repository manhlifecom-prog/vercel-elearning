import "@/app/student-nav-rail.css";
import "@/app/login-admin-compact.css";
import AdminNavigation from "./AdminNavigation";
import Link from "next/link";
import { Suspense } from "react";
import {
  Bell,
  BotMessageSquare,
  ChevronDown,
  Crown,
  LogOut,
  Music2,
  Play,
  Settings,
  Sparkles,
} from "lucide-react";
import type { AppUser } from "@/lib/types";
import { logoutAction } from "@/app/actions";
import { SessionGuard } from "@/components/SessionGuard";
import { WorkspaceNav } from "@/components/WorkspaceNav";
import { StudentNavToggle } from "@/components/StudentNavRail";
import { studentNavBootScript } from "@/lib/student-nav";
import { getUnreadNotificationCount } from "@/lib/portal";

type Props = {
  user?: AppUser | null;
  children: React.ReactNode;
  compact?: boolean;
  workspace?: boolean;
  administration?: string;
  /** Start with the icon rail when the learner has no stored preference. */
  preferNavRail?: boolean;
};

export async function AppShell({ user, children, compact, workspace, administration, preferNavRail = false }: Props) {
  const isStudentWorkspace = !compact && Boolean(user && workspace);
  const unreadCount = isStudentWorkspace ? getUnreadNotificationCount(user) : Promise.resolve(0);

  return (
    <div className={`app-shell${administration ? " administration-shell" : ""}`}>
      {user?.role === "student" ? <SessionGuard /> : null}
      <div className="top-bar">
        <Sparkles size={15} />
        <span>Tham gia Math Coaching 1:1 cùng Thầy Vinh — Cá nhân hoá lộ trình, bứt phá điểm số!</span>
        <a href="https://thayvinhtoan.vn/mathcoaching">Tìm hiểu ngay →</a>
      </div>
      {!compact && user ? (
        <header className="header">
          <Link prefetch={false} href="/learn/tvt-free-secret-gifts" className="logo" aria-label="Thầy Vinh Toán">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="https://thayvinhtoan.vn/assets/media/mathcoaching-logo-official-600.png" alt="Thầy Vinh Toán" />
          </Link>
          <nav className="community-nav" aria-label="Mạng xã hội Thầy Vinh">
            <a className="community-social youtube" href="https://www.youtube.com/@thayvinhtoan9543" target="_blank" rel="noreferrer" aria-label="YouTube Thầy Vinh Toán">
              <Play size={15} fill="currentColor" />
            </a>
            <a className="community-social facebook" href="https://www.facebook.com/thayvinhtoansodo/" target="_blank" rel="noreferrer" aria-label="Facebook Thầy Vinh Toán">f</a>
            <a className="community-social tiktok" href="https://www.tiktok.com/@thayvinhtoan" target="_blank" rel="noreferrer" aria-label="TikTok Thầy Vinh Toán">
              <Music2 size={17} />
            </a>
          </nav>
          <div className="header-actions">
            <Link prefetch={false} className="btn ai-header-button" href="/ai"><BotMessageSquare size={18} /> Thầy Vinh AI</Link>
            <a className="btn upgrade-button" href="https://thayvinhtoan.vn/mathcoaching">
              <Crown size={16} /> Nâng cấp
            </a>
            <Link prefetch={false} className="header-icon-button" href="/notifications" aria-label="Thông báo">
              <Bell size={20} />
              <Suspense fallback={null}><UnreadCount pending={unreadCount} /></Suspense>
            </Link>
            {user.role === "admin" || user.role === "manager" ? (
              <Link prefetch={false} className="btn secondary" href="/admin">
                <Settings size={16} />
                Quản trị
              </Link>
            ) : null}
            <details className="user-menu">
              <summary>
                <span className="user-avatar">{(user.name || user.email).slice(0, 1).toUpperCase()}</span>
                <span className="user-copy">
                  <strong>{user.name || "Học viên Thầy Vinh"}</strong>
                  <small>{user.role === "admin" ? "Admin" : user.role === "manager" ? "Quản lý" : user.currentGrade ? `Học sinh lớp ${user.currentGrade}` : user.email}</small>
                </span>
                <ChevronDown size={16} />
              </summary>
              <div className="user-menu-popover">
                <span>{user.email}</span>
                <form action={logoutAction}>
                  <button type="submit"><LogOut size={15} /> Đăng xuất</button>
                </form>
              </div>
            </details>
          </div>
        </header>
      ) : null}
      {administration && user ? <div className="management-workspace"><AdminNavigation section={administration} role={user.role}/><div className="management-content">{children}</div></div> : isStudentWorkspace ? (
        <div className="student-workspace">
          <aside id="student-nav-menu" className="student-nav" aria-label="Menu khu học">
            <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: studentNavBootScript(preferNavRail) }} />
            <StudentNavToggle />
            <WorkspaceNav unreadCount={0} unreadBadge={<Suspense fallback={null}><UnreadCount pending={unreadCount} /></Suspense>} />
            <div className="student-upgrade-card">
              <strong><Crown size={17} /> Nâng cấp tài khoản</strong>
              <p>Mở khóa lộ trình học và đặc quyền riêng cùng Thầy Vinh.</p>
              <a href="https://thayvinhtoan.vn/mathcoaching">Nâng cấp ngay →</a>
            </div>
          </aside>
          <div className="student-workspace-main">{children}</div>
        </div>
      ) : children}
    </div>
  );
}

async function UnreadCount({ pending }: { pending: Promise<number> }) {
  const count = await pending;
  return count ? <span className="nav-count">{count > 99 ? "99+" : count}</span> : null;
}
