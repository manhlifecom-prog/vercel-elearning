# Thầy Vinh Elearning - Vercel

Next.js app thay cho bản Google Apps Script. UI giữ phong cách màn học hiện tại giống YouTube: video lớn, playlist bên phải, mobile vuốt playlist bên dưới.

## Chạy local

```bash
cd "/Users/manhsandbox/Documents/Codex/Thầy Vinh Toán/vercel-elearning"
npm run dev
```

Nếu chưa có Supabase env, app tự chạy demo:

- Admin: `admin@demo.com` / `admin123`
- Student: `student@demo.com` / `student123`

## Cấu hình Supabase thật

1. Tạo Supabase project.
2. Mở SQL editor và chạy `supabase/schema.sql`.
3. Chạy thêm `supabase/seed-content.sql` nếu muốn có khóa mẫu.
4. Copy `.env.example` thành `.env.local` và điền:

```bash
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
CLOUDFLARE_ACCOUNT_ID=...
CLOUDFLARE_API_TOKEN=...
CLOUDFLARE_R2_BUCKET=...
CLOUDFLARE_R2_ACCESS_KEY_ID=...
CLOUDFLARE_R2_SECRET_ACCESS_KEY=...
```

`SUPABASE_SERVICE_ROLE_KEY` chỉ dùng server-side cho admin CRUD, không được expose ra client.
Cloudflare token và R2 secret cũng chỉ để trong Vercel env, không đưa ra browser.

## Upload video Cloudflare

- Admin mở `/admin/studio/[courseId]`.
- Bật `Chỉnh sửa`, chọn bài học rồi upload file video.
- Browser PUT file trực tiếp lên Cloudflare R2 bằng signed URL.
- Server gọi Cloudflare Stream copy từ R2 để encode và phát bằng player Cloudflare.
- R2 giữ file gốc để admin tải lại; học viên chỉ thấy nút tải khi bài học bật `Cho học viên tải video gốc`.
- R2 bucket cần CORS cho domain Vercel với method `PUT`, `GET` và header `Content-Type`.

## Deploy Vercel

```bash
npm run build
vercel
vercel --prod
```

Trong Vercel Project Settings, thêm đủ Supabase env và Cloudflare env giống `.env.example`.

## Routes

- `/login`: đăng nhập.
- `/courses`: khóa học được gán.
- `/learn/[courseId]`: giao diện học video.
- `/admin`: quản lý khóa học, video, học viên, phân quyền.
- `/admin/studio/[courseId]`: Course Studio, chỉnh sửa bài học ngay trên giao diện giống trang học.

## Video links

Hỗ trợ YouTube/youtu.be/embed, Loom, Wistia, direct mp4/webm/ogg, GHL/filesafe media và fallback mở link ngoài cho GHL page không nhúng được.
