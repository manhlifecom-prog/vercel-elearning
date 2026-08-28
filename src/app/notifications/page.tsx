import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { markNotificationReadAction } from "@/app/actions";
import { getMembershipAccess } from "@/lib/auth";
import { publicAccountUrl } from "@/lib/app-origin";
import { listNotifications } from "@/lib/portal";

export default async function NotificationsPage(){const access=await getMembershipAccess();if(!access.user)redirect(publicAccountUrl({mode:"login",reason:access.denialReason}));const items=await listNotifications(access.user);return <AppShell user={access.user} workspace><main className="page portal-page"><div className="dashboard-head"><div><h1 className="section-title">Thông báo</h1><p className="section-subtitle">Cập nhật về tài khoản, khóa học và hướng dẫn từ Thầy Vinh.</p></div></div><div className="notification-list">{items.map(item=><article className={`portal-card notification-item ${item.read?"":"unread"}`} key={item.id}><div><span className="notification-kind">{item.kind}</span><h2>{item.title}</h2><p>{item.body}</p><small>{new Intl.DateTimeFormat("vi-VN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Ho_Chi_Minh"}).format(new Date(item.publishedAt))}</small></div><div className="row-actions">{item.href?<Link className="btn small secondary" href={item.href}>Xem chi tiết</Link>:null}{!item.read?<form action={markNotificationReadAction}><input type="hidden" name="notificationId" value={item.id}/><button className="btn small" type="submit">Đã đọc</button></form>:null}</div></article>)}{!items.length?<div className="empty-state">Chưa có thông báo mới.</div>:null}</div></main></AppShell>}
