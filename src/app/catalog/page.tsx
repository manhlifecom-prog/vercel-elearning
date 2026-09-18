import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { getMembershipAccess } from "@/lib/auth";
import { getCourseCatalog } from "@/lib/data";
import { publicAccountUrl } from "@/lib/app-origin";

export default async function CatalogPage(){const access=await getMembershipAccess();if(!access.user)redirect(publicAccountUrl({mode:"login",reason:access.denialReason}));const courses=await getCourseCatalog(access.user);return <AppShell user={access.user} workspace><main className="page portal-page"><div className="dashboard-head"><div><h1 className="section-title">Kho khóa học</h1><p className="section-subtitle">Các lộ trình hiện có của Thầy Vinh Toán.</p></div></div><div className="product-grid">{courses.map(course=><article className="portal-card product-card" key={course.id}><span className={`tag ${course.hasAccess?"green":""}`}>{course.hasAccess?"Đã mở":"Chưa mở"}</span><h2>{course.title}</h2><p>{course.subtitle||course.description}</p>{course.hasAccess?<Link className="btn" href={`/learn/${course.id}`}>Vào học</Link>:<a className="btn secondary" href={course.salesUrl||"https://thayvinhtoan.vn/mathcoaching"}>Tìm hiểu</a>}</article>)}{!courses.length?<div className="empty-state">Kho khóa học đang được cập nhật.</div>:null}</div></main></AppShell>}
