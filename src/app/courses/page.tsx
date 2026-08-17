/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { redirect } from "next/navigation";
import { PlayCircle } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { getMembershipAccess } from "@/lib/auth";
import { getDashboard } from "@/lib/data";
import type { Course } from "@/lib/types";
import { publicAccountUrl } from "@/lib/app-origin";

export default async function CoursesPage({ searchParams }: { searchParams: Promise<{ password?: string }> }) {
  const access = await getMembershipAccess();
  if (!access.user) redirect(publicAccountUrl({ mode: "login", reason: access.denialReason }));
  const user = access.user;
  const query = await searchParams;
  const courses = await getDashboard(user);

  return (
    <AppShell user={user} workspace>
      <main className="page">
        {query.password === "updated" ? <div className="message password-updated-message" role="status">Mật khẩu đã được đổi. Tài khoản và toàn bộ quyền khóa học được giữ nguyên.</div> : null}
        <div className="dashboard-head">
          <div>
            <h1 className="section-title">Kho quà tặng Bí mật</h1>
            <p className="section-subtitle">Tài khoản đã sẵn sàng. Con có thể xem video, mở tài liệu và lưu tiến độ ngay.</p>
          </div>
        </div>
        <div className="course-grid">
          {courses.length ? courses.map((course) => <CourseCard course={course} key={course.id} />) : <div className="empty-state">Kho quà tặng chưa thể cấp quyền. Vui lòng đăng xuất và thử lại sau ít phút.</div>}
        </div>
        <section className="membership-next-step" aria-labelledby="math-coaching-next-title">
          <div>
            <span>Bước tiếp theo hoàn toàn tự nguyện</span>
            <h2 id="math-coaching-next-title">Muốn con được kèm cặp theo lịch học rõ ràng?</h2>
            <p>Phụ huynh có thể tìm hiểu Math Coaching khi cần. Việc xem quà tặng Free không tự đăng ký hoặc mua chương trình này.</p>
          </div>
          <a className="btn green" href="https://thayvinhtoan.vn/mathcoaching">Tìm hiểu Math Coaching</a>
        </section>
      </main>
    </AppShell>
  );
}

function CourseCard({ course }: { course: Course }) {
  const percent = course.progress?.percent || 0;
  return (
    <article className="course-card">
      <div className="course-cover">
        {course.coverUrl ? <img loading="lazy" decoding="async" src={course.coverUrl} alt="" /> : null}
        <span>TV</span>
      </div>
      <div className="course-body">
        <h2>{course.title}</h2>
        <p>{course.subtitle || course.description || "Khóa học video của Thầy Vinh Toán."}</p>
        <div>
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${percent}%` }} />
          </div>
          <p className="progress-copy">
            {percent}% hoàn thành - {course.lessonCount || course.progress?.lessonCount || 0} bài học
          </p>
        </div>
        <Link className="btn course-button" href={`/learn/${course.id}`} prefetch={false}>
          <PlayCircle size={17} />
          Vào học
        </Link>
      </div>
    </article>
  );
}
