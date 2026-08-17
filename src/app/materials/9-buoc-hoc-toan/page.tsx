import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { getCurrentUser } from "@/lib/auth";
import { getCourseDetail } from "@/lib/data";
import { TVT_FREE_GIFT_COURSE_ID } from "@/lib/membership";
import { membershipUrl } from "@/lib/app-origin";

const steps = [
  ["Xác định mục tiêu", "Chọn mục tiêu vừa sức và một nhịp học đều đặn để con biết mình đang hướng tới điều gì."],
  ["Lấp lỗ hổng kiến thức", "Quay lại phần nền tảng còn thiếu trước khi học tiếp nội dung khó hơn."],
  ["Hiểu cách giải", "Nhận diện dạng bài, hiểu từng bước và trình bày lời giải rõ ràng thay vì học thuộc máy móc."],
  ["Ghi chú bằng sơ đồ tư duy", "Tóm tắt ý chính, công thức và mối liên hệ bằng nhánh, từ khóa và hình ảnh dễ nhớ."],
  ["Ôn lại có khoảng cách", "Chia nội dung thành phần nhỏ, gợi nhớ chủ động và quay lại đúng lúc để củng cố trí nhớ."],
  ["Luyện bài từ dễ đến khó", "Làm đủ bài nền tảng trước, sau đó tăng độ khó và xem lại nguyên nhân của từng lỗi sai."],
  ["Kết hợp nhịp học phù hợp", "Dùng phiên học ngắn, nghỉ hợp lý, tự kiểm tra và trao đổi khi con chưa hiểu."],
  ["Tăng tốc trước kỳ kiểm tra", "Lập lịch ôn, luyện theo dạng đề và dành thêm thời gian cho phần con còn yếu."],
  ["Chuẩn bị ngày kiểm tra", "Đọc kỹ đề, phân bổ thời gian, làm phần chắc chắn trước và kiểm tra lại bài nếu còn thời gian."],
] as const;

export default async function NineStepMaterialPage() {
  const user = await getCurrentUser();
  if (!user) redirect(membershipUrl("/login"));
  const course = await getCourseDetail(user, TVT_FREE_GIFT_COURSE_ID);
  if (!course) notFound();

  return (
    <AppShell user={user} workspace>
      <main className="material-page">
        <nav className="material-breadcrumb" aria-label="Đường dẫn">
          <Link href="/courses">Kho Bí mật</Link><span aria-hidden="true">/</span><span>9 bước học Toán</span>
        </nav>
        <header className="material-hero">
          <span className="material-eyebrow">Tài liệu dành cho thành viên Free</span>
          <h1>9 bước giúp con học Toán có phương pháp</h1>
          <p>Phiên bản tóm tắt từ nội dung của Thầy Vinh. Phụ huynh có thể cùng con chọn một bước cần nhất để bắt đầu, không cần làm tất cả trong một ngày.</p>
        </header>
        <section className="material-step-grid" aria-label="Chín bước học Toán">
          {steps.map(([title, description], index) => (
            <article className="material-step" key={title}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <div><h2>{title}</h2><p>{description}</p></div>
            </article>
          ))}
        </section>
        <section className="material-callout">
          <div>
            <span>Bước tiếp theo hoàn toàn tự nguyện</span>
            <h2>Muốn con có lịch học và người kèm cặp rõ ràng?</h2>
            <p>Math Coaching là chương trình riêng. Tài khoản và quà tặng miễn phí của gia đình vẫn được giữ nguyên dù phụ huynh chưa đăng ký.</p>
          </div>
          <a className="btn green" href="https://thayvinhtoan.vn/mathcoaching">Tìm hiểu Math Coaching</a>
        </section>
      </main>
    </AppShell>
  );
}
