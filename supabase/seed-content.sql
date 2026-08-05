insert into public.elearning_courses (id, title, subtitle, description, status, sort_order)
values
  ('course_math_foundation', 'Bí mật giúp con giỏi Toán', 'Chuỗi video nền tảng dành cho cha mẹ và học sinh', 'Khóa học video của Thầy Vinh Toán.', 'active', 1)
on conflict (id) do update set
  title = excluded.title,
  subtitle = excluded.subtitle,
  description = excluded.description,
  status = excluded.status,
  sort_order = excluded.sort_order;

insert into public.elearning_sections (id, course_id, title, status, sort_order, total_duration)
values
  ('sec_parent', 'course_math_foundation', 'Phần 1: Bí mật giúp con giỏi Toán (Dành cho cha mẹ)', 'active', 1, '38 phút'),
  ('sec_student', 'course_math_foundation', 'Phần 2: Bí mật giúp con giỏi Toán (Dành cho con)', 'active', 2, '42 phút'),
  ('sec_story', 'course_math_foundation', 'Phần 3: Câu chuyện học giỏi Toán', 'active', 3, '24 phút')
on conflict (id) do update set
  title = excluded.title,
  status = excluded.status,
  sort_order = excluded.sort_order,
  total_duration = excluded.total_duration;

insert into public.elearning_lessons (id, section_id, course_id, title, duration, label, src, intro, is_important, status, sort_order, provider_type, embed_url, thumb)
values
  ('lesson_01', 'sec_parent', 'course_math_foundation', '3 BÍ MẬT giúp con giỏi Toán ngay cả khi con MẤT GỐC!', '12:30', '1', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'Video mở đầu giúp cha mẹ hiểu các nguyên tắc quan trọng để con tiến bộ môn Toán.', true, 'active', 1, 'youtube', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1', 'https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg'),
  ('lesson_02', 'sec_parent', 'course_math_foundation', 'Kinh nghiệm giảng dạy Toán của Thầy Vinh như nào?', '08:45', '2', 'https://youtu.be/jNQXAC9IVRw', 'Thầy Vinh chia sẻ kinh nghiệm giảng dạy và cách xây lộ trình học đúng trình độ.', false, 'active', 2, 'youtube', 'https://www.youtube-nocookie.com/embed/jNQXAC9IVRw?rel=0&modestbranding=1', 'https://img.youtube.com/vi/jNQXAC9IVRw/hqdefault.jpg')
on conflict (id) do update set
  title = excluded.title,
  src = excluded.src,
  intro = excluded.intro,
  status = excluded.status,
  sort_order = excluded.sort_order,
  provider_type = excluded.provider_type,
  embed_url = excluded.embed_url,
  thumb = excluded.thumb;

-- Sau khi tạo user trong Supabase Auth, gán quyền học bằng email:
-- insert into public.elearning_enrollments (email, course_id, status)
-- values ('student@example.com', 'course_math_foundation', 'active')
-- on conflict (email, course_id) do update set status = 'active';
