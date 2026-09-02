import type {
  AdminData,
  AppUser,
  Course,
  CourseDetail,
  Enrollment,
  Lesson,
  ProgressRecord,
  ProgressSummary,
  Section,
} from "./types";
import { decorateLesson } from "./video";

export const demoUsers: AppUser[] = [
  {
    id: "demo-admin",
    email: "admin@demo.com",
    name: "Quản trị Thầy Vinh",
    role: "admin",
    status: "active",
  },
  {
    id: "demo-student",
    email: "student@demo.com",
    name: "Học viên Demo",
    role: "student",
    status: "active",
  },
];

export const demoPasswords: Record<string, string> = {
  "admin@demo.com": "admin123",
  "student@demo.com": "student123",
};

const courses: Course[] = [
  {
    id: "course_math_foundation",
    title: "Bí mật giúp con giỏi Toán",
    subtitle: "Chuỗi video nền tảng dành cho cha mẹ và học sinh",
    description: "Khóa học video của Thầy Vinh Toán.",
    coverUrl: "",
    status: "active",
    sortOrder: 1,
  },
  {
    id: "course_exam_booster",
    title: "Tăng tốc điểm thi Toán",
    subtitle: "Lộ trình luyện đề và xử lý lỗi sai",
    description: "Khóa học mẫu để kiểm tra trang danh sách khóa học.",
    coverUrl: "",
    status: "active",
    sortOrder: 2,
  },
];

const sections: Section[] = [
  {
    id: "sec_parent",
    courseId: "course_math_foundation",
    title: "Phần 1: Bí mật giúp con giỏi Toán (Dành cho cha mẹ)",
    description: "",
    status: "active",
    sortOrder: 1,
    totalDuration: "38 phút",
  },
  {
    id: "sec_student",
    courseId: "course_math_foundation",
    title: "Phần 2: Bí mật giúp con giỏi Toán (Dành cho con)",
    description: "",
    status: "active",
    sortOrder: 2,
    totalDuration: "42 phút",
  },
  {
    id: "sec_story",
    courseId: "course_math_foundation",
    title: "Phần 3: Câu chuyện học giỏi Toán",
    description: "",
    status: "active",
    sortOrder: 3,
    totalDuration: "24 phút",
  },
  {
    id: "sec_exam",
    courseId: "course_exam_booster",
    title: "Lộ trình tăng tốc",
    description: "",
    status: "active",
    sortOrder: 1,
    totalDuration: "25 phút",
  },
];

const rawLessons: Omit<Lesson, "provider">[] = [
  {
    id: "lesson_01",
    sectionId: "sec_parent",
    courseId: "course_math_foundation",
    title: "3 BÍ MẬT giúp con giỏi Toán ngay cả khi con MẤT GỐC!",
    duration: "12:30",
    label: "1",
    src: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    thumb: "",
    registerUrl: "",
    intro: "Video mở đầu giúp cha mẹ hiểu các nguyên tắc quan trọng để con tiến bộ môn Toán.",
    isImportant: true,
    status: "active",
    sortOrder: 1,
  },
  {
    id: "lesson_02",
    sectionId: "sec_parent",
    courseId: "course_math_foundation",
    title: "Kinh nghiệm giảng dạy Toán của Thầy Vinh như nào?",
    duration: "08:45",
    label: "2",
    src: "https://youtu.be/jNQXAC9IVRw",
    thumb: "",
    registerUrl: "",
    intro: "Thầy Vinh chia sẻ kinh nghiệm giảng dạy và cách xây lộ trình học đúng trình độ.",
    isImportant: false,
    status: "active",
    sortOrder: 2,
  },
  {
    id: "lesson_03",
    sectionId: "sec_parent",
    courseId: "course_math_foundation",
    title: "7 PHƯƠNG PHÁP Thầy Vinh dùng để con GIỎI TOÁN.",
    duration: "16:20",
    label: "3",
    src: "https://www.youtube.com/embed/dQw4w9WgXcQ",
    thumb: "",
    registerUrl: "",
    intro: "Giới thiệu các phương pháp giúp học sinh học Toán có hệ thống và hiểu bản chất.",
    isImportant: true,
    status: "active",
    sortOrder: 3,
  },
  {
    id: "lesson_04",
    sectionId: "sec_student",
    courseId: "course_math_foundation",
    title: "Kĩ năng đặt mục tiêu & theo đuổi mục tiêu",
    duration: "10:10",
    label: "4",
    src: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    thumb: "",
    registerUrl: "",
    intro: "Bài học giúp học sinh biết đặt mục tiêu học tập rõ ràng và theo đuổi đến cùng.",
    isImportant: false,
    status: "active",
    sortOrder: 1,
  },
  {
    id: "lesson_05",
    sectionId: "sec_student",
    courseId: "course_math_foundation",
    title: "Bí quyết đạt điểm thi tối đa P1",
    duration: "11:00",
    label: "5",
    src: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    thumb: "",
    registerUrl: "",
    intro: "Cách chuẩn bị bài, ôn tập và tiếp cận kỳ thi chủ động.",
    isImportant: false,
    status: "active",
    sortOrder: 2,
  },
  {
    id: "lesson_06",
    sectionId: "sec_story",
    courseId: "course_math_foundation",
    title: "Thầy Vinh từ MẤT GỐC TOÁN trở thành học sinh giỏi TOP ĐẦU!",
    duration: "24:00",
    label: "6",
    src: "https://example.com/ghl-video-page",
    thumb: "",
    registerUrl: "",
    intro: "Câu chuyện của Thầy Vinh và các bước học Toán hiệu quả từ mất gốc đến tiến bộ thực chất.",
    isImportant: true,
    status: "active",
    sortOrder: 1,
  },
  {
    id: "exam_01",
    sectionId: "sec_exam",
    courseId: "course_exam_booster",
    title: "Cách rà soát lỗi sai trước kỳ thi",
    duration: "09:30",
    label: "1",
    src: "https://www.youtube.com/watch?v=jNQXAC9IVRw",
    thumb: "",
    registerUrl: "",
    intro: "Bài mẫu cho khóa tăng tốc điểm thi.",
    isImportant: false,
    status: "active",
    sortOrder: 1,
  },
];

const lessons = rawLessons.map(decorateLesson);

const enrollments: Enrollment[] = [
  {
    id: "enr_01",
    userId: "demo-student",
    email: "student@demo.com",
    courseId: "course_math_foundation",
    status: "active",
  },
];

const progress: ProgressRecord[] = [
  {
    id: "prg_01",
    userId: "demo-student",
    courseId: "course_math_foundation",
    lessonId: "lesson_01",
    status: "completed",
    watchSeconds: 750,
    completedAt: new Date().toISOString(),
    lastWatchedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

function summarize(userId: string, courseId: string, lessonList: Lesson[]): ProgressSummary {
  const rows = progress.filter((row) => row.userId === userId && row.courseId === courseId);
  const completed = new Set(rows.filter((row) => row.status === "completed").map((row) => row.lessonId));
  const latest = rows.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))[0];
  return {
    completedCount: completed.size,
    lessonCount: lessonList.length,
    percent: lessonList.length ? Math.round((completed.size * 100) / lessonList.length) : 0,
    lastLessonId: latest?.lessonId || "",
  };
}

export function findDemoUserByEmail(email: string) {
  return demoUsers.find((user) => user.email === email.toLowerCase()) || null;
}

export function findDemoUserById(id: string) {
  return demoUsers.find((user) => user.id === id) || null;
}

export function getDemoDashboard(user: AppUser) {
  const allowed = user.role === "admin"
    ? courses
    : courses.filter((course) =>
        enrollments.some(
          (row) =>
            row.status === "active" &&
            row.courseId === course.id &&
            (row.userId === user.id || row.email === user.email),
        ),
      );
  return allowed
    .filter((course) => user.role === "admin" || course.status === "active")
    .map((course) => {
      const lessonList = lessons.filter((lesson) => lesson.courseId === course.id && lesson.status === "active");
      return {
        ...course,
        lessonCount: lessonList.length,
        progress: summarize(user.id, course.id, lessonList),
      };
    });
}

export function getDemoCourse(user: AppUser, courseId: string): CourseDetail | null {
  const course = getDemoDashboard(user).find((item) => item.id === courseId);
  if (!course) return null;
  const sectionList = sections
    .filter((section) => section.courseId === courseId && (user.role === "admin" || section.status === "active"))
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((section) => ({
      ...section,
      lessons: lessons
        .filter((lesson) => lesson.sectionId === section.id && (user.role === "admin" || lesson.status === "active"))
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((lesson) => ({
          ...lesson,
          progress:
            progress.find(
              (row) => row.userId === user.id && row.courseId === courseId && row.lessonId === lesson.id,
            ) || null,
        })),
    }));
  return {
    ...course,
    sections: sectionList,
  };
}

export function getDemoAdminData(): AdminData {
  const demoExpiry = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
  return {
    counts: {
      users: demoUsers.length,
      courses: courses.length,
      lessons: lessons.length,
      enrollments: enrollments.length,
    },
    courses: courses.map((course) => ({
      ...course,
      lessonCount: lessons.filter((lesson) => lesson.courseId === course.id).length,
    })),
    users: demoUsers,
    sections,
    lessons,
    enrollments: enrollments.map((row) => ({
      ...row,
      courseTitle: courses.find((course) => course.id === row.courseId)?.title || row.courseId,
    })),
    videoAssets: [],
    members: [
      {
        userId: "demo-student",
        email: "student@demo.com",
        name: "Học viên Demo",
        status: "active",
        crmStudentId: "",
        phone: "",
        currentGrade: 6,
        grantedGrades: [6],
        accountSource: "manual",
        approvedAt: new Date().toISOString(),
        courseIds: ["course_math_foundation"],
        courseTitles: ["Bí mật giúp con giỏi Toán"],
        accessStartsAt: new Date().toISOString(),
        accessExpiresAt: demoExpiry,
        accessDays: 365,
        accessState: "active",
        remainingDays: 365,
        sessionActive: false,
        lastSeenAt: "",
      },
    ],
  };
}

export function demoSaveProgress(user: AppUser, courseId: string, lessonId: string, status: "in_progress" | "completed") {
  return {
    id: `demo_${Date.now()}`,
    userId: user.id,
    courseId,
    lessonId,
    status,
    watchSeconds: 0,
    completedAt: status === "completed" ? new Date().toISOString() : "",
    lastWatchedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}
