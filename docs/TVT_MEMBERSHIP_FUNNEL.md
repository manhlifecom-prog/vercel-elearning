# Thầy Vinh Toán Free Membership Funnel

## Phạm vi và ranh giới

- `https://thayvinhtoan.vn/` trở thành trang public thu hút Free membership.
- `https://thayvinhtoan.vn/hoc` là cổng đăng nhập/catalog/học tập mang thương hiệu Thầy Vinh Toán của tenant `thay-vinh-toan`.
- `https://bimat.thayvinhtoan.vn/` chỉ phục vụ phễu 3 buổi Zoom miễn phí; không dùng làm host đăng nhập hay kho học.
- `/mathcoaching`, `/mathcoaching/checkout`, `/mathcoaching/ghidanh`, `/mathcoaching/thanhtoan` và các sales page hiện hành giữ nguyên route, payload và payment flow.
- Không sao chép thương hiệu, nội dung, asset hoặc dữ liệu từ Khánh Hùng Academy. Chỉ tham khảo information architecture: announcement, navigation, free-study CTA, catalog và app learning access.

## Mô hình quyền

| Lớp | Quy tắc |
|---|---|
| Identity | Supabase Auth; Google là luồng tạo/đăng nhập Free membership. |
| Membership | Profile `student` active thuộc tenant `thay-vinh-toan`. Không đồng nghĩa có quyền paid. |
| Catalog | Chỉ course `status=active`, `catalog_visibility=public` được hiển thị công khai. |
| Free access | Chỉ course `access_model=free_membership`; grant idempotent khi login thành công. |
| VIP 199K | Chỉ course `tvt-vip-3-zoom-replays-video-12m`; đủ 3 replay và video chuyên sâu đã xác minh; enrollment phải có `verified_payment` từ SePay. Không dùng grant thủ công/placeholder. |
| Verified payment | CRM phải tìm thấy `bank_transactions`: provider SePay, transfer in, amount > 0, `matched_paid`, match đúng order. Trang success/checkout không phải bằng chứng. |
| Learning | `/courses` chỉ liệt kê enrollment còn hiệu lực; `/learn/[courseId]` kiểm tra lại entitlement phía server. |

## Mapping riêng cho `math_coaching_video_199k`

- Không quét toàn bộ `paid_entitlement`. Sản phẩm chỉ cấp các course/lesson có trong mapping exact đã được duyệt.
- Mapping server-only ở `TVT_MATH_COACHING_VIDEO_199K_ENTITLEMENT_MAP`, dạng JSON: `{"product":"math_coaching_video_199k","version":"<audit-version>","courses":[{"courseId":"<verified-course-id>","requiredLessonIds":["<verified-lesson-id>"]}]}`.
- Không điền ID mẫu. Mỗi ID phải được đối chiếu trong kho TVT canonical, đúng tenant, `paid_entitlement`, `active`; từng lesson bắt buộc phải `active` và có source phát được hoặc managed asset `ready` đúng course/lesson.
- Endpoint nội bộ `GET /hoc/api/integrations/crm/products/math-coaching-video-199k/readiness` yêu cầu `CRM_ELEARNING_SHARED_SECRET`, `no-store`, trả `503` cho mọi trạng thái chưa sẵn sàng. CRM không được provision khi endpoint chưa trả `ready=true`.

## Dữ liệu additive

- Course: `tenant_key`, `access_model`, `catalog_visibility`, `sales_url`.
- Enrollment: `tenant_key`, `entitlement_basis`, `payment_evidence_id`.
- Mặc định mọi course cũ là `paid_entitlement/private`; migration không tự publish hay tự mở quyền.
- Trigger DB fail-closed chặn Free membership grant vào paid course, chặn verified-payment grant thiếu evidence.
- Không seed course, offer, giá, lộ trình hoặc sales URL.

## Trình tự phát hành

1. Review preview `deploy-static/membership-preview.html`; không thay root production.
2. Backup/verify đúng TVT Supabase project; apply `20260801090000_tvt_membership_access_model.sql`.
3. Chọn rõ course nào Free/public. Nội dung còn lại giữ paid/private.
4. Deploy `vercel-elearning`; QA cổng `thayvinhtoan.vn/hoc`, Google new account, returning login, Free grant idempotent, paid route negative, expired/suspended cases, mobile.
5. Deploy CRM paid-evidence guard cùng contract; canary bằng mock/test identity, không giao dịch hay email thật.
6. Chỉ sau khi 2–5 xanh mới thay `deploy-static/index.html` bằng bản membership đã duyệt. Chạy route regression cho tất cả Math Coaching paths trước/sau alias.

## Gate bắt buộc

- Anonymous không đọc lesson/video URL private.
- Free user không mở paid course bằng URL trực tiếp.
- Login lặp lại không tạo enrollment trùng.
- Order `paid` nhưng không có verified SePay match không cấp paid entitlement.
- Verified payment retry không gia hạn/cấp trùng.
- Root membership không gửi form, email, Zalo hay tạo order ngầm.
- Hash/smoke cho `/mathcoaching` và toàn bộ checkout/enroll/payment route giữ nguyên.
