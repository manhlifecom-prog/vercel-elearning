import Link from "next/link";
import { redirect } from "next/navigation";
import { BookOpen, Clock3, PlayCircle, Target } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { getMembershipAccess } from "@/lib/auth";
import { getDashboard } from "@/lib/data";
import { publicAccountUrl } from "@/lib/app-origin";

export default async function DashboardPage() {
  const access = await getMembershipAccess();
  if (!access.user) redirect(publicAccountUrl({ mode: "login", reason: access.denialReason }));
  const courses = await getDashboard(access.user);
  const lessons = courses.reduce((sum, course) => sum + (course.progress?.lessonCount || course.lessonCount || 0), 0);
  const completed = courses.reduce((sum, course) => sum + (course.progress?.completedCount || 0), 0);
  const current = courses.find((course) => course.progress?.lastLessonId) || courses[0];
  return <AppShell user={access.user} workspace><main className="page portal-page">
    <div className="portal-hero"><div><span>Khu học của con</span><h1>Chào {access.user.name || "con"}, mình học tiếp nhé!</h1><p>Mọi khóa học, tiến độ và hỗ trợ được tập trung ở đây.</p></div>{current ? <Link className="btn" href={`/learn/${current.id}`}><PlayCircle size={18}/> Học tiếp</Link> : null}</div>
    <div className="portal-stats"><Stat icon={<BookOpen/>} label="Khóa đang học" value={courses.length}/><Stat icon={<Target/>} label="Bài đã hoàn thành" value={`${completed}/${lessons}`}/><Stat icon={<Clock3/>} label="Tiến độ chung" value={`${lessons ? Math.round(completed * 100 / lessons) : 0}%`}/></div>
    <section className="portal-card"><h2>Tiếp tục học</h2>{current ? <div className="continue-row"><div><strong>{current.title}</strong><p>{current.subtitle || "Lộ trình học của Thầy Vinh Toán"}</p></div><div className="progress-ring">{current.progress?.percent || 0}%</div></div> : <p>Chưa có khóa học đang hoạt động.</p>}</section>
  </main></AppShell>;
}
function Stat({icon,label,value}:{icon:React.ReactNode;label:string;value:string|number}){return <div className="portal-stat"><span>{icon}</span><div><strong>{value}</strong><small>{label}</small></div></div>}
