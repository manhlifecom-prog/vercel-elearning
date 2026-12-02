"use client";

import { FormEvent, useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
const loadStaffAccessPanel = () => import("./StaffAccessPanel");
const StaffAccessPanel = dynamic(loadStaffAccessPanel, { loading: () => <p role="status">Đang mở quản lý nhân sự…</p> });
import {
  adminBulkAddLessonsAction,
  adminListMembersAction,
  adminListCourseVideosAction,
  adminListEnrollmentsAction,
  adminManageMemberAction,
  adminProvisionMemberAction,
  adminSaveCourseAction,
  adminSaveEnrollmentAction,
  adminSaveLessonAction,
  adminSaveSectionAction,
} from "@/app/actions";
import type { AdminData, Course, Enrollment, Lesson, MemberAccount, Section } from "@/lib/types";
import { providerLabel } from "@/lib/video";

type Tab = "members" | "courses" | "content" | "enrollments" | "staff";

export function AdminConsole({ initialData,initialTab="members",canManageStaff=true }: { initialData: AdminData;initialTab?:Tab;canManageStaff?:boolean }) {
  const [tab] = useState<Tab>(initialTab);
  const [courses, setCourses] = useState(initialData.courses);
  const [sections, setSections] = useState(initialData.sections);
  const [lessons, setLessons] = useState(initialData.lessons);
  const [enrollments, setEnrollments] = useState(initialData.enrollments);
  const [members, setMembers] = useState(initialData.members);
  const [selectedCourseId, setSelectedCourseId] = useState(initialData.courses[0]?.id || "");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [notice, setNotice] = useState("");
  const [enrollmentSearch, setEnrollmentSearch] = useState("");
  const [memberSearch, setMemberSearch] = useState("");
  const [issuedCredential, setIssuedCredential] = useState<{ email: string; password: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(()=>{
    if(initialTab==='content')reloadVideos();
    if(initialTab==='enrollments')reloadEnrollments();
    // The page remounts for each left-menu route; load only the selected area.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);

  const selectedSections = useMemo(
    () => sections.filter((section) => section.courseId === selectedCourseId),
    [sections, selectedCourseId],
  );

  function run(message: string, task: () => Promise<unknown>) {
    setNotice("Đang xử lý...");
    startTransition(async () => {
      try {
        await task();
        setNotice(message);
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Có lỗi khi xử lý.");
      }
    });
  }

  function reloadVideos(courseId = selectedCourseId, sectionId = selectedSectionId) {
    run("Đã tải danh sách video.", async () => {
      const result = await adminListCourseVideosAction(courseId, sectionId, 120, 0);
      setSections(result.sections);
      setLessons(result.lessons);
    });
  }

  function reloadMembers(query = memberSearch) {
    run("Đã tải danh sách tài khoản thành viên.", async () => {
      setMembers(await adminListMembersAction(query, 100));
    });
  }

  function reloadEnrollments(courseId = selectedCourseId, query = enrollmentSearch) {
    run("Đã tải danh sách phân quyền.", async () => {
      const result = await adminListEnrollmentsAction(courseId, query, 50, 0);
      setEnrollments(result.items);
    });
  }

  function saveCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    run("Đã lưu khóa học.", async () => {
      await adminSaveCourseAction(form);
      const title = String(form.get("title") || "");
      const id = String(form.get("id") || "");
      if (id) {
        setCourses((current) =>
          current.map((course) => (course.id === id ? { ...course, title, subtitle: String(form.get("subtitle") || "") } : course)),
        );
      }
    });
  }

  function saveSection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    run("Đã lưu phần học.", async () => {
      await adminSaveSectionAction(form);
      reloadVideos(String(form.get("courseId") || selectedCourseId), "");
    });
  }

  function saveLesson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    run("Đã lưu video.", async () => {
      await adminSaveLessonAction({
        courseId: String(form.get("courseId") || selectedCourseId),
        sectionId: String(form.get("sectionId") || selectedSectionId || selectedSections[0]?.id || ""),
        title: String(form.get("title") || ""),
        src: String(form.get("src") || ""),
        duration: String(form.get("duration") || ""),
        label: String(form.get("label") || ""),
        intro: String(form.get("intro") || ""),
        status: String(form.get("status") || "active") as "active" | "draft" | "archived" | "inactive",
        sortOrder: Number(form.get("sortOrder") || 0),
        isImportant: form.get("isImportant") === "on",
      });
      reloadVideos(String(form.get("courseId") || selectedCourseId), "");
      formElement.reset();
    });
  }

  function bulkAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const courseId = String(form.get("courseId") || selectedCourseId);
    const sectionId = String(form.get("sectionId") || selectedSectionId || selectedSections[0]?.id || "");
    const lines = String(form.get("links") || "");
    run("Đã thêm video hàng loạt.", async () => {
      await adminBulkAddLessonsAction(courseId, sectionId, lines);
      reloadVideos(courseId, "");
      formElement.reset();
    });
  }

  function saveEnrollment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const courseId = String(form.get("courseId") || selectedCourseId);
    run("Đã gán khóa học.", async () => {
      await adminSaveEnrollmentAction(form);
      const result = await adminListEnrollmentsAction(courseId, "", 50, 0);
      setEnrollments(result.items);
      formElement.reset();
    });
  }

  function saveMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    run("Đã kích hoạt tài khoản và cấp quyền 2 khối lớp.", async () => {
      const result = await adminProvisionMemberAction({
        email: String(form.get("email") || ""),
        name: String(form.get("name") || ""),
        currentGrade: Number(form.get("currentGrade") || 0),
        durationDays: Number(form.get("durationDays") || 365),
        accessStartsAt: String(form.get("accessStartsAt") || "") || undefined,
        password: String(form.get("password") || "") || undefined,
        activationSource: "manual",
        note: String(form.get("note") || ""),
      });
      setMembers((current) => [result.member, ...current.filter((member) => member.userId !== result.member.userId)]);
      setIssuedCredential(result.temporaryPassword ? { email: result.member.email, password: result.temporaryPassword } : null);
      formElement.reset();
    });
  }

  function manageMember(member: MemberAccount, action: "reset_password" | "suspend" | "activate" | "renew") {
    const successMessage = action === "renew"
      ? "Đã gia hạn thêm 365 ngày."
      : action === "reset_password"
        ? "Đã tạo mật khẩu mới và đăng xuất phiên cũ."
        : action === "suspend"
          ? "Đã khóa tài khoản thành viên."
          : "Đã mở lại tài khoản thành viên.";
    run(successMessage, async () => {
      const result = await adminManageMemberAction({ email: member.email, action, durationDays: 365 });
      setMembers((current) => [result.member, ...current.filter((item) => item.userId !== result.member.userId)]);
      setIssuedCredential(result.temporaryPassword ? { email: member.email, password: result.temporaryPassword } : null);
    });
  }

  return (
    <main className="page admin-page">
      <div className="dashboard-head">
        <div>
          <h1 className="section-title">{tab === "staff" ? "Nhân sự & phân quyền" : "Quản trị Elearning"}</h1>
          <p className="section-subtitle">{tab === "staff" ? "Danh sách người phụ trách và cài đặt quyền truy cập." : "Quản lý tài khoản học viên, khóa học và quyền của nhân sự."}</p>
        </div>
      </div>

      {tab !== "staff" ? <div className="admin-metrics">
        <Metric label="Học viên" value={initialData.counts.users} />
        <Metric label="Khóa học" value={initialData.counts.courses} />
        <Metric label="Video" value={initialData.counts.lessons} />
        <Metric label="Phân quyền" value={initialData.counts.enrollments} />
      </div> : null}

      {notice ? <div className={notice.includes("lỗi") || notice.includes("Thiếu") ? "message error" : "message"}>{notice}</div> : null}

      <div className="admin-shell">
        <section className="admin-main" aria-busy={isPending}>
          {tab === "staff" && canManageStaff ? <StaffAccessPanel /> : null}
          {tab === "members" ? (
            <MembersTab
              credential={issuedCredential}
              members={members}
              onManage={manageMember}
              onSave={saveMember}
              onSearch={(event) => {
                event.preventDefault();
                reloadMembers(memberSearch);
              }}
              query={memberSearch}
              setQuery={setMemberSearch}
            />
          ) : null}
          {tab === "courses" ? <CoursesTab courses={courses} onSave={saveCourse} /> : null}
          {tab === "content" ? (
            <ContentTab
              courses={courses}
              sections={selectedSections}
              lessons={lessons.filter((lesson) => lesson.courseId === selectedCourseId)}
              selectedCourseId={selectedCourseId}
              selectedSectionId={selectedSectionId}
              onCourse={(courseId) => {
                setSelectedCourseId(courseId);
                setSelectedSectionId("");
                reloadVideos(courseId, "");
              }}
              onSection={(sectionId) => {
                setSelectedSectionId(sectionId);
                reloadVideos(selectedCourseId, sectionId);
              }}
              onSaveSection={saveSection}
              onSaveLesson={saveLesson}
              onBulkAdd={bulkAdd}
            />
          ) : null}
          {tab === "enrollments" ? (
            <EnrollmentsTab
              courses={courses}
              enrollments={enrollments}
              selectedCourseId={selectedCourseId}
              query={enrollmentSearch}
              setQuery={setEnrollmentSearch}
              onCourse={(courseId) => {
                setSelectedCourseId(courseId);
                reloadEnrollments(courseId, enrollmentSearch);
              }}
              onSearch={(event) => {
                event.preventDefault();
                reloadEnrollments(selectedCourseId, enrollmentSearch);
              }}
              onSave={saveEnrollment}
            />
          ) : null}
        </section>
      </div>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function CoursesTab({ courses, onSave }: { courses: Course[]; onSave: (event: FormEvent<HTMLFormElement>) => void }) {
  return (
    <div className="admin-grid">
      <form className="admin-card" onSubmit={onSave}>
        <h2>Thêm / sửa khóa học</h2>
        <label className="field"><span>ID khóa học</span><input name="id" placeholder="course_math_foundation" /></label>
        <label className="field"><span>Tên khóa học</span><input name="title" required placeholder="Bí mật giúp con giỏi Toán" /></label>
        <label className="field"><span>Mô tả ngắn</span><input name="subtitle" placeholder="Chuỗi video nền tảng" /></label>
        <label className="field"><span>Ảnh bìa</span><input name="coverUrl" placeholder="https://..." /></label>
        <label className="field"><span>Trạng thái</span><select name="status" defaultValue="active"><option value="active">Hiện</option><option value="draft">Nháp</option><option value="archived">Ẩn</option></select></label>
        <label className="field"><span>Thứ tự</span><input name="sortOrder" type="number" defaultValue="1" /></label>
        <button className="btn" type="submit">Lưu khóa học</button>
      </form>
      <div className="admin-card">
        <h2>Danh sách khóa học</h2>
        <div className="table-list">
          {courses.map((course) => (
            <div className="table-row" key={course.id}>
              <div><strong>{course.title}</strong><span>{course.subtitle || course.id}</span></div>
              <div className="row-actions">
                <Link className="btn small secondary" href={`/admin/studio/${course.id}`}>
                  Mở Studio
                </Link>
                <span className={`tag ${course.status === "active" ? "green" : ""}`}>{statusLabel(course.status)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ContentTab({
  courses,
  sections,
  lessons,
  selectedCourseId,
  selectedSectionId,
  onCourse,
  onSection,
  onSaveSection,
  onSaveLesson,
  onBulkAdd,
}: {
  courses: Course[];
  sections: Section[];
  lessons: Lesson[];
  selectedCourseId: string;
  selectedSectionId: string;
  onCourse: (courseId: string) => void;
  onSection: (sectionId: string) => void;
  onSaveSection: (event: FormEvent<HTMLFormElement>) => void;
  onSaveLesson: (event: FormEvent<HTMLFormElement>) => void;
  onBulkAdd: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <div className="admin-grid">
      <div className="admin-card span-2">
        <div className="admin-toolbar">
          <label className="field"><span>Khóa học</span><select value={selectedCourseId} onChange={(event) => onCourse(event.target.value)}>{courses.map((course) => <option value={course.id} key={course.id}>{course.title}</option>)}</select></label>
          <label className="field"><span>Phần học</span><select value={selectedSectionId} onChange={(event) => onSection(event.target.value)}><option value="">Tất cả phần học</option>{sections.map((section) => <option value={section.id} key={section.id}>{section.title}</option>)}</select></label>
        </div>
      </div>
      <form className="admin-card" onSubmit={onSaveSection}>
        <h2>Thêm phần học</h2>
        <input type="hidden" name="courseId" value={selectedCourseId} />
        <label className="field"><span>Tiêu đề phần</span><input name="title" required placeholder="Phần 1: ..." /></label>
        <label className="field"><span>Tổng thời lượng</span><input name="totalDuration" placeholder="38 phút" /></label>
        <label className="field"><span>Thứ tự</span><input name="sortOrder" type="number" defaultValue="1" /></label>
        <button className="btn" type="submit">Lưu phần học</button>
      </form>
      <form className="admin-card" onSubmit={onSaveLesson}>
        <h2>Thêm video</h2>
        <input type="hidden" name="courseId" value={selectedCourseId} />
        <label className="field"><span>Phần học</span><select name="sectionId" defaultValue={selectedSectionId || sections[0]?.id || ""}>{sections.map((section) => <option value={section.id} key={section.id}>{section.title}</option>)}</select></label>
        <label className="field"><span>Tiêu đề video</span><input name="title" required /></label>
        <label className="field"><span>Link video</span><input name="src" required placeholder="YouTube, GHL, mp4..." /></label>
        <label className="field"><span>Thời lượng</span><input name="duration" placeholder="12:30" /></label>
        <label className="field"><span>Giới thiệu</span><textarea name="intro" rows={3} /></label>
        <button className="btn" type="submit">Thêm video</button>
      </form>
      <form className="admin-card span-2" onSubmit={onBulkAdd}>
        <h2>Bulk paste video</h2>
        <input type="hidden" name="courseId" value={selectedCourseId} />
        <label className="field"><span>Phần học</span><select name="sectionId" defaultValue={selectedSectionId || sections[0]?.id || ""}>{sections.map((section) => <option value={section.id} key={section.id}>{section.title}</option>)}</select></label>
        <label className="field">
          <span>Mỗi dòng: Tiêu đề | Thời lượng | Link</span>
          <textarea name="links" rows={6} placeholder="Bài 1 | 12:30 | https://youtube.com/..." />
        </label>
        <button className="btn green" type="submit">Thêm hàng loạt</button>
      </form>
      <div className="admin-card span-2">
        <h2>Video trong khóa</h2>
        <div className="table-list">
          {lessons.map((lesson) => (
            <div className="table-row" key={lesson.id}>
              <div><strong>{lesson.title}</strong><span>{lesson.duration || "Đang cập nhật"} - {providerLabel(lesson.provider)}</span></div>
              <div className="row-actions">
                <Link className="btn small secondary" href={`/admin/studio/${lesson.courseId}`}>
                  Studio
                </Link>
                <span className={`tag ${lesson.status === "active" ? "green" : ""}`}>{statusLabel(lesson.status)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function MembersTab({
  credential,
  members,
  onManage,
  onSave,
  onSearch,
  query,
  setQuery,
}: {
  credential: { email: string; password: string } | null;
  members: MemberAccount[];
  onManage: (member: MemberAccount, action: "reset_password" | "suspend" | "activate" | "renew") => void;
  onSave: (event: FormEvent<HTMLFormElement>) => void;
  onSearch: (event: FormEvent<HTMLFormElement>) => void;
  query: string;
  setQuery: (value: string) => void;
}) {
  return (
    <div className="member-admin-layout">
      <details className="member-activation-disclosure">
      <summary className="member-activation-summary"><span>Kích hoạt thành viên mới</span><small>Cấp tài khoản khóa video · bấm để mở form</small></summary>
      <form className="admin-card member-activation-card" onSubmit={onSave}>
        <div className="member-card-heading">
          <div>
            <span className="member-kicker">Cấp tài khoản khóa video</span>
            <h2>Kích hoạt thành viên</h2>
          </div>
          <span className="tag green">2 khối lớp</span>
        </div>
        <p className="member-form-note">Hệ thống tự cấp khối hiện tại và khối kế tiếp. Hết thời hạn sẽ tự ngừng quyền xem.</p>
        <div className="member-form-grid">
          <label className="field"><span>Email đăng nhập</span><input name="email" type="email" required placeholder="phuhuynh@email.com" /></label>
          <label className="field"><span>Tên học viên</span><input name="name" required placeholder="Nguyễn Minh Anh" /></label>
          <label className="field"><span>Khối hiện tại</span><select name="currentGrade" defaultValue="6">{Array.from({ length: 12 }, (_, index) => index + 1).map((grade) => <option key={grade} value={grade}>Lớp {grade} + lớp {Math.min(12, grade + 1)}</option>)}</select></label>
          <label className="field"><span>Thời hạn</span><select name="durationDays" defaultValue="365"><option value="30">30 ngày</option><option value="90">90 ngày</option><option value="180">180 ngày</option><option value="365">365 ngày</option><option value="730">730 ngày</option></select></label>
          <label className="field"><span>Ngày bắt đầu</span><input name="accessStartsAt" type="date" /></label>
          <label className="field"><span>Mật khẩu</span><input name="password" type="text" minLength={8} placeholder="Để trống để tự tạo" /></label>
        </div>
        <label className="field"><span>Ghi chú</span><input name="note" placeholder="Đơn hàng / người duyệt / ghi chú gia hạn" /></label>
        <button className="btn member-activate-btn" type="submit">Kích hoạt và cấp quyền học</button>
      </form>
      </details>

      {credential ? (
        <section className="credential-card" aria-live="polite">
          <div><span>Thông tin gửi cho học viên</span><strong>{credential.email}</strong><code>{credential.password}</code></div>
          <button className="btn small secondary" onClick={() => void navigator.clipboard.writeText(`${credential.email}\n${credential.password}`)} type="button">Sao chép tài khoản</button>
        </section>
      ) : null}

      <section className="admin-card member-list-card">
        <div className="member-list-head">
          <div><h2>Tài khoản thành viên</h2><p>{members.length} tài khoản đang hiển thị</p></div>
          <form className="admin-search" onSubmit={onSearch}>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm tên, email, mã CRM..." />
            <button className="btn small" type="submit">Tìm</button>
          </form>
        </div>
        <div className="member-table-wrap">
          <table className="member-table">
            <thead><tr><th>Thành viên</th><th>Quyền khối lớp</th><th>Thời hạn</th><th>Phiên học</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
            <tbody>
              {members.map((member) => (
                <tr key={member.userId}>
                  <td data-label="Thành viên"><strong>{member.name}</strong><span>{member.email}</span><small>{member.accountSource === "crm_auto" ? "Tự động từ CRM" : member.crmStudentId ? "Kích hoạt trên CRM" : "Kích hoạt thủ công"}</small></td>
                  <td data-label="Quyền khối lớp"><strong>{member.currentGrade ? `Lớp ${member.currentGrade} + lớp ${Math.min(12, member.currentGrade + 1)}` : "Chưa chọn lớp"}</strong><span>{member.courseTitles.join(", ") || "Chưa gán khóa"}</span></td>
                  <td data-label="Thời hạn"><strong>{formatMemberDate(member.accessExpiresAt)}</strong><span>{member.accessExpiresAt ? `Còn ${member.remainingDays} ngày` : "Chưa có thời hạn"}</span></td>
                  <td data-label="Phiên học"><span className={`member-session ${member.sessionActive ? "online" : ""}`}>{member.sessionActive ? "Đang đăng nhập" : "Không hoạt động"}</span><small>{member.lastSeenAt ? `Gần nhất ${formatMemberDate(member.lastSeenAt, true)}` : "Chưa có phiên"}</small></td>
                  <td data-label="Trạng thái"><span className={`tag member-state-${member.accessState}`}>{memberStateLabel(member.accessState)}</span></td>
                  <td data-label="Thao tác">
                    <div className="member-row-actions">
                      <button className="btn small secondary" onClick={() => onManage(member, "renew")} type="button">+365 ngày</button>
                      <button className="btn small secondary" onClick={() => onManage(member, "reset_password")} type="button">Tạo mật khẩu</button>
                      <button className={`btn small ${member.status === "active" ? "danger" : "green"}`} onClick={() => onManage(member, member.status === "active" ? "suspend" : "activate")} type="button">{member.status === "active" ? "Khóa" : "Mở"}</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!members.length ? <div className="empty-state compact">Chưa có tài khoản thành viên phù hợp.</div> : null}
        </div>
      </section>
    </div>
  );
}

const STATUS_LABELS: Record<string, string> = { active: "Đang hiện", draft: "Nháp", archived: "Đã ẩn", inactive: "Tạm tắt" };
function statusLabel(status: string) { return STATUS_LABELS[status] || status; }

function memberStateLabel(state: MemberAccount["accessState"]) {
  return ({ active: "Đang học", expiring: "Sắp hết hạn", expired: "Hết hạn", pending: "Chờ cấp quyền", suspended: "Đã khóa" })[state];
}

function formatMemberDate(value: string, withTime = false) {
  if (!value) return "Chưa có";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("vi-VN", withTime
    ? { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }
    : { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" }).format(date);
}

function EnrollmentsTab({
  courses,
  enrollments,
  selectedCourseId,
  query,
  setQuery,
  onCourse,
  onSearch,
  onSave,
}: {
  courses: Course[];
  enrollments: Enrollment[];
  selectedCourseId: string;
  query: string;
  setQuery: (value: string) => void;
  onCourse: (courseId: string) => void;
  onSearch: (event: FormEvent<HTMLFormElement>) => void;
  onSave: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <div className="admin-grid">
      <form className="admin-card" onSubmit={onSave}>
        <h2>Gán khóa học</h2>
        <label className="field"><span>Email học viên</span><input name="email" type="email" required /></label>
        <label className="field"><span>Khóa học</span><select name="courseId" defaultValue={selectedCourseId}>{courses.map((course) => <option value={course.id} key={course.id}>{course.title}</option>)}</select></label>
        <label className="field"><span>Trạng thái</span><select name="status" defaultValue="active"><option value="active">Đang học</option><option value="archived">Ẩn quyền</option></select></label>
        <button className="btn" type="submit">Gán khóa</button>
      </form>
      <div className="admin-card">
        <h2>Danh sách phân quyền</h2>
        <div className="admin-toolbar compact">
          <select value={selectedCourseId} onChange={(event) => onCourse(event.target.value)}>
            <option value="">Tất cả khóa học</option>
            {courses.map((course) => <option value={course.id} key={course.id}>{course.title}</option>)}
          </select>
        </div>
        <form className="admin-search" onSubmit={onSearch}>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm email..." />
          <button className="btn small" type="submit">Tìm</button>
        </form>
        <div className="table-list">
          {enrollments.map((item) => (
            <div className="table-row" key={item.id}>
              <div><strong>{item.email}</strong><span>{item.courseTitle || item.courseId}</span></div>
              <span className={`tag ${item.status === "active" ? "green" : ""}`}>{statusLabel(item.status)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
