import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { getMembershipAccess } from "@/lib/auth";
import { getDashboard } from "@/lib/data";
import { publicAccountUrl } from "@/lib/app-origin";

export default async function ProgressPage(){const access=await getMembershipAccess();if(!access.user)redirect(publicAccountUrl({mode:"login",reason:access.denialReason}));const courses=await getDashboard(access.user);return <AppShell user={access.user} workspace><main className="page portal-page"><div className="dashboard-head"><div><h1 className="section-title">Tiến độ học</h1><p className="section-subtitle">Theo dõi chính xác những bài con đã học và phần còn lại.</p></div></div><div className="progress-list">{courses.map(course=><article className="portal-card progress-course" key={course.id}><div><h2>{course.title}</h2><p>{course.progress?.completedCount||0}/{course.progress?.lessonCount||course.lessonCount||0} bài hoàn thành</p></div><strong>{course.progress?.percent||0}%</strong><div className="progress-bar"><div className="progress-fill" style={{width:`${course.progress?.percent||0}%`}}/></div><Link className="btn small" href={`/learn/${course.id}`}>Tiếp tục học</Link></article>)}{!courses.length?<div className="empty-state">Chưa có tiến độ học.</div>:null}</div></main></AppShell>}
