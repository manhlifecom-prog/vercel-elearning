"use client";

import { FormEvent, useEffect, useState, useTransition } from "react";
import { listPortalAdministrators, setPortalAdministrator } from "@/app/admin/staff-actions";

type Staff = Awaited<ReturnType<typeof listPortalAdministrators>>[number];
export default function StaffAccessPanel() {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();
  useEffect(() => { let active = true; listPortalAdministrators().then(items => { if (active) setStaff(items); }).catch(() => { if (active) setNotice("Chưa tải được danh sách quản trị viên."); }); return () => { active = false; }; }, []);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(async () => {
      try {
        const result = await setPortalAdministrator({ email: String(form.get("email")), role: form.get("role") === "admin" ? "admin" : form.get("role") === "manager" ? "manager" : "student" });
        if (!result.ok) { setNotice(result.error); return; }
        setStaff(await listPortalAdministrators());
        setNotice("Đã cập nhật quyền. Nhân sự tải lại khu học để thấy mục Quản trị.");
      } catch (error) { setNotice(error instanceof Error ? error.message : "Chưa cập nhật được quyền."); }
    });
  }
  return <div className="admin-grid">
    <form className="admin-card" onSubmit={submit} aria-busy={pending}>
      <h2>Cấp quyền quản lý thủ công</h2>
      <p>Nhân sự đăng nhập khu học một lần bằng email của mình. Admin nhập đúng email bên dưới để cấp hoặc thu hồi quyền.</p>
      <label className="field"><span>Email nhân sự</span><input name="email" type="email" required /></label>
      <label className="field"><span>Quyền trong khu học</span><select name="role" defaultValue="manager"><option value="manager">Quản lý · học sinh, khóa học và đề</option><option value="admin">Quản trị viên · toàn bộ khu học</option><option value="student">Học viên · thu hồi quyền quản trị</option></select></label>
      <p>Quản lý được quản lý học sinh, khóa học và đề. Chỉ admin được cấp hoặc thu hồi quyền nhân sự.</p>
      <button className="btn" disabled={pending}>{pending ? "Đang cập nhật…" : "Lưu quyền"}</button>
      {notice ? <p role="status">{notice}</p> : null}
    </form>
    <section className="admin-card"><h2>Admin và nhân sự quản lý</h2><div className="table-list">{staff.map(person => <div className="table-row" key={person.id}><div><strong>{person.full_name || person.email}</strong><span>{person.email}</span></div><span>{person.role === "manager" ? "Quản lý" : "Admin"} · {person.status === "active" ? "Đang hoạt động" : "Tạm khóa"}</span></div>)}</div></section>
    <section className="admin-card span-2"><h2>Bàn giao cho Thầy Vinh</h2><ol><li>Tại Thành viên: tạo hoặc tìm học viên; kích hoạt, gia hạn, khóa/mở tài khoản.</li><li>Tại Phân quyền: cấp hoặc thu hồi khóa học theo email.</li><li>Tại Nhân sự quản lý: cấp quyền cho người phụ trách bằng tài khoản riêng.</li><li>Kiểm tra đăng nhập của người nhận trước khi thu hồi quyền của người bàn giao.</li></ol></section>
  </div>;
}
