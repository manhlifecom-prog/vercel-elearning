import type { WorkshopMaterialManifest, WorkshopMaterialLesson } from "@/lib/workshop-materials";

const lesson = (id: string, title: string, intro: string, provider: WorkshopMaterialLesson["provider"], playbackUrl: string, important = true, thumbnailUrl = ""): WorkshopMaterialLesson => ({
  id,
  title,
  intro,
  duration: "Đang cập nhật",
  label: id.slice(-2),
  important,
  provider,
  providerName: provider === "video" ? "Video" : "Video bài học",
  playbackUrl,
  thumbnailUrl,
});

// This permanent public sales handout is independent from workshop access,
// activation state and expiry timestamps.
export const PERMANENT_PARENT_MATERIAL_MANIFEST: WorkshopMaterialManifest = {
  courseId: "tvt-free-secret-gifts",
  title: "Bí mật giúp con giỏi Toán",
  subtitle: "Chuỗi video nền tảng dành cho cha mẹ và học sinh",
  description: "8 bài học miễn phí giúp gia đình hiểu cách học Toán có hệ thống, đặt mục tiêu và xây phương pháp học phù hợp.",
  coverUrl: "https://assets.cdn.filesafe.space/Pviksab6nabv4MOTIApM/media/6650c63f9fbc2e75c26ce8d0.jpeg",
  capturedAt: "2026-08-01T12:10:00.000Z",
  sections: [
    {
      id: "tvt-free-secret-gifts-parent",
      title: "Phần 1: Bí mật giúp con giỏi Toán (Dành cho cha mẹ)",
      description: "",
      lessons: [
        lesson("tvt-free-secret-gifts-lesson-01", "3 BÍ MẬT giúp con giỏi Toán ngay cả khi con MẤT GỐC!", "Video mở đầu giúp cha mẹ hiểu các nguyên tắc quan trọng để con tiến bộ môn Toán.", "video", "https://assets.cdn.filesafe.space/Pviksab6nabv4MOTIApM/media/676b9050540e17133a5f363b.mp4"),
        lesson("tvt-free-secret-gifts-lesson-02", "Kinh nghiệm giảng dạy Toán của Thầy Vinh như nào?", "Thầy Vinh chia sẻ kinh nghiệm giảng dạy và cách xây lộ trình học đúng trình độ.", "iframe", "https://www.loom.com/embed/13dc7344503a4431a596f1f8ff271438?hide_owner=true&hide_share=true&hide_title=true&hideEmbedTopBar=true", false, "https://cdn.loom.com/sessions/thumbnails/13dc7344503a4431a596f1f8ff271438-with-play.gif"),
        lesson("tvt-free-secret-gifts-lesson-03", "7 PHƯƠNG PHÁP Thầy Vinh dùng để con GIỎI TOÁN.", "Giới thiệu 7 phương pháp giúp học sinh học Toán có hệ thống và hiểu bản chất.", "iframe", "https://www.loom.com/embed/3f892b85428444bb8251c30d82c1b9c4?hide_owner=true&hide_share=true&hide_title=true&hideEmbedTopBar=true", true, "https://cdn.loom.com/sessions/thumbnails/3f892b85428444bb8251c30d82c1b9c4-with-play.gif"),
      ],
    },
    {
      id: "tvt-free-secret-gifts-student",
      title: "Phần 2: Bí mật giúp con giỏi Toán (Dành cho con)",
      description: "",
      lessons: [
        lesson("tvt-free-secret-gifts-lesson-04", "Kĩ năng đặt mục tiêu & theo đuổi mục tiêu", "Bài học giúp học sinh biết đặt mục tiêu học tập rõ ràng và theo đuổi đến cùng.", "iframe", "https://fast.wistia.net/embed/iframe/zlpeni13pq?videoFoam=true"),
        lesson("tvt-free-secret-gifts-lesson-05", "Bí quyết đạt điểm thi tối đa P1", "Phần 1 về cách chuẩn bị bài, ôn tập và tiếp cận kỳ thi chủ động.", "iframe", "https://fast.wistia.net/embed/iframe/0nwzid1068?videoFoam=true"),
        lesson("tvt-free-secret-gifts-lesson-06", "Bí quyết đạt điểm thi tối đa P2", "Phần 2 về cách học, luyện tập và xử lý bài thi theo phương pháp rõ ràng.", "iframe", "https://fast.wistia.net/embed/iframe/x1cev69hln?videoFoam=true"),
        lesson("tvt-free-secret-gifts-lesson-07", "Bí quyết đạt điểm thi tối đa P3", "Phần 3 giúp học sinh củng cố tư duy ôn thi và sự tự tin.", "iframe", "https://fast.wistia.net/embed/iframe/pk0nm3xlu0?videoFoam=true"),
      ],
    },
    {
      id: "tvt-free-secret-gifts-story",
      title: "Phần 3: Câu chuyện học giỏi Toán",
      description: "",
      lessons: [
        lesson("tvt-free-secret-gifts-lesson-08", "Thầy Vinh từ MẤT GỐC TOÁN trở thành học sinh giỏi TOP ĐẦU!", "Câu chuyện của Thầy Vinh và 9 bước học Toán hiệu quả từ mất gốc đến tiến bộ thực chất.", "iframe", "https://fast.wistia.net/embed/iframe/pz4tj8147w?videoFoam=true"),
      ],
    },
  ],
};
