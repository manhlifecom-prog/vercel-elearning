import Link from "next/link";
import {
  Bell,
  BookOpen,
  CalendarDays,
  ChevronDown,
  CircleHelp,
  Crown,
  LayoutDashboard,
  LibraryBig,
  LogOut,
  PackageOpen,
  Settings,
  Sparkles,
  Target,
  UserRound,
} from "lucide-react";
import type { AppUser } from "@/lib/types";
import { logoutAction } from "@/app/actions";
import { SessionGuard } from "@/components/SessionGuard";

type Props = {
  user?: AppUser | null;
  children: React.ReactNode;
  compact?: boolean;
  workspace?: boolean;
};

export function AppShell({ user, children, compact, workspace }: Props) {
  const isStudentWorkspace = !compact && Boolean(user && workspace);

  return (
    <div className="app-shell">
      {user?.role === "student" ? <SessionGuard /> : null}
      <div className="top-bar">
        <Sparkles size={15} />
        <span>Tham gia Math Coaching 1:1 cùng Thầy Vinh — Cá nhân hoá lộ trình, bứt phá điểm số!</span>
        <a href="https://thayvinhtoan.vn/mathcoaching">Tìm hiểu ngay →</a>
      </div>
      {!compact && user ? (
        <header className="header">
          <Link href="/learn/tvt-free-secret-gifts" className="logo" aria-label="Thầy Vinh Toán">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="https://thayvinhtoan.vn/assets/media/mathcoaching-logo-official-600.png" alt="Thầy Vinh Toán" />
          </Link>
          <nav className="header-nav" aria-label="Điều hướng chính">
            <a href="https://thayvinhtoan.vn/#phuong-phap">Phương pháp</a>
            <Link href="/courses">Kho khóa học</Link>
            <a href="https://thayvinhtoan.vn/mathcoaching">Math Coaching</a>
            <a href="https://thayvinhtoan.vn/#lien-he">Hỗ trợ</a>
          </nav>
          <div className="header-actions">
            <a className="btn upgrade-button" href="https://thayvinhtoan.vn/mathcoaching">
              <Crown size={16} /> Nâng cấp
            </a>
            <button className="header-icon-button" type="button" aria-label="Thông báo">
              <Bell size={20} />
              <span>3</span>
            </button>
            {user.role === "admin" ? (
              <Link className="btn secondary" href="/admin">
                <Settings size={16} />
                Quản trị
              </Link>
            ) : null}
            <details className="user-menu">
              <summary>
                <span className="user-avatar">{(user.name || user.email).slice(0, 1).toUpperCase()}</span>
                <span className="user-copy">
                  <strong>{user.name || "Học viên Thầy Vinh"}</strong>
                  <small>{user.currentGrade ? `Học sinh lớp ${user.currentGrade}` : user.email}</small>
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
      {isStudentWorkspace ? (
        <div className="student-workspace">
          <aside className="student-nav">
            <NavGroup title="Học tập">
              <Link href="/learn/tvt-free-secret-gifts"><LayoutDashboard size={19} /> Tổng quan</Link>
              <Link className="is-active" href="/learn/tvt-free-secret-gifts"><BookOpen size={19} /> Khóa học của tôi</Link>
              <Link href="/learn/tvt-free-secret-gifts"><Target size={19} /> Tiến độ học</Link>
            </NavGroup>
            <NavGroup title="Tài khoản">
              <Link href="/courses"><UserRound size={19} /> Hồ sơ</Link>
              <Link href="/courses"><Bell size={19} /> Thông báo <b className="nav-count">3</b></Link>
            </NavGroup>
            <NavGroup title="Khám phá">
              <Link href="/courses"><LibraryBig size={19} /> Kho khóa học</Link>
              <a href="https://thayvinhtoan.vn/mathcoaching"><PackageOpen size={19} /> Sản phẩm bổ trợ</a>
              <a href="https://thayvinhtoan.vn/mathcoaching"><CalendarDays size={19} /> Math Coaching</a>
              <a href="https://thayvinhtoan.vn/#lien-he"><CircleHelp size={19} /> Hỗ trợ</a>
            </NavGroup>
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

function NavGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="student-nav-group"><h2>{title}</h2><nav>{children}</nav></section>;
}
