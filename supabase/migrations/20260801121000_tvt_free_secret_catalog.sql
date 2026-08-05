-- Publish one factual free-membership course. The IDs are namespaced so this
-- migration cannot move or overwrite lessons from the older demo course.

insert into public.elearning_courses (
  id,
  title,
  subtitle,
  description,
  cover_url,
  status,
  sort_order,
  tenant_key,
  access_model,
  catalog_visibility,
  sales_url,
  updated_at
)
values (
  'tvt-free-secret-gifts',
  'Bí mật giúp con giỏi Toán',
  'Chuỗi video nền tảng dành cho cha mẹ và học sinh',
  '8 bài học miễn phí giúp gia đình hiểu cách học Toán có hệ thống, đặt mục tiêu và xây phương pháp học phù hợp.',
  'https://assets.cdn.filesafe.space/Pviksab6nabv4MOTIApM/media/6650c63f9fbc2e75c26ce8d0.jpeg',
  'active',
  1,
  'thay-vinh-toan',
  'free_membership',
  'public',
  'https://thayvinhtoan.vn/mathcoaching',
  now()
)
on conflict (id) do update set
  title = excluded.title,
  subtitle = excluded.subtitle,
  description = excluded.description,
  cover_url = excluded.cover_url,
  status = excluded.status,
  sort_order = excluded.sort_order,
  tenant_key = excluded.tenant_key,
  access_model = excluded.access_model,
  catalog_visibility = excluded.catalog_visibility,
  sales_url = excluded.sales_url,
  updated_at = now();

insert into public.elearning_sections (
  id,
  course_id,
  title,
  description,
  status,
  sort_order,
  total_duration,
  updated_at
)
values
  (
    'tvt-free-secret-gifts-parent',
    'tvt-free-secret-gifts',
    'Phần 1: Bí mật giúp con giỏi Toán (Dành cho cha mẹ)',
    '',
    'active',
    1,
    'Đang cập nhật',
    now()
  ),
  (
    'tvt-free-secret-gifts-student',
    'tvt-free-secret-gifts',
    'Phần 2: Bí mật giúp con giỏi Toán (Dành cho con)',
    '',
    'active',
    2,
    'Đang cập nhật',
    now()
  ),
  (
    'tvt-free-secret-gifts-story',
    'tvt-free-secret-gifts',
    'Phần 3: Câu chuyện học giỏi Toán',
    '',
    'active',
    3,
    'Đang cập nhật',
    now()
  )
on conflict (id) do update set
  course_id = excluded.course_id,
  title = excluded.title,
  description = excluded.description,
  status = excluded.status,
  sort_order = excluded.sort_order,
  total_duration = excluded.total_duration,
  updated_at = now();

insert into public.elearning_lessons (
  id,
  section_id,
  course_id,
  title,
  duration,
  label,
  src,
  thumb,
  register_url,
  intro,
  is_important,
  status,
  sort_order,
  provider_type,
  embed_url,
  download_enabled,
  updated_at
)
values
  (
    'tvt-free-secret-gifts-lesson-01',
    'tvt-free-secret-gifts-parent',
    'tvt-free-secret-gifts',
    '3 BÍ MẬT giúp con giỏi Toán ngay cả khi con MẤT GỐC!',
    'Đang cập nhật',
    '01',
    'https://assets.cdn.filesafe.space/Pviksab6nabv4MOTIApM/media/676b9050540e17133a5f363b.mp4',
    '',
    '',
    'Video mở đầu giúp cha mẹ hiểu các nguyên tắc quan trọng để con tiến bộ môn Toán.',
    true,
    'active',
    1,
    'file',
    'https://assets.cdn.filesafe.space/Pviksab6nabv4MOTIApM/media/676b9050540e17133a5f363b.mp4',
    false,
    now()
  ),
  (
    'tvt-free-secret-gifts-lesson-02',
    'tvt-free-secret-gifts-parent',
    'tvt-free-secret-gifts',
    'Kinh nghiệm giảng dạy Toán của Thầy Vinh như nào?',
    'Đang cập nhật',
    '02',
    'https://www.loom.com/share/13dc7344503a4431a596f1f8ff271438',
    'https://cdn.loom.com/sessions/thumbnails/13dc7344503a4431a596f1f8ff271438-with-play.gif',
    '',
    'Thầy Vinh chia sẻ kinh nghiệm giảng dạy và cách xây lộ trình học đúng trình độ.',
    false,
    'active',
    2,
    'loom',
    'https://www.loom.com/embed/13dc7344503a4431a596f1f8ff271438?hide_owner=true&hide_share=true&hide_title=true&hideEmbedTopBar=true',
    false,
    now()
  ),
  (
    'tvt-free-secret-gifts-lesson-03',
    'tvt-free-secret-gifts-parent',
    'tvt-free-secret-gifts',
    '7 PHƯƠNG PHÁP Thầy Vinh dùng để con GIỎI TOÁN.',
    'Đang cập nhật',
    '03',
    'https://www.loom.com/share/3f892b85428444bb8251c30d82c1b9c4',
    'https://cdn.loom.com/sessions/thumbnails/3f892b85428444bb8251c30d82c1b9c4-with-play.gif',
    '/materials/9-buoc-hoc-toan',
    'Giới thiệu 7 phương pháp giúp học sinh học Toán có hệ thống và hiểu bản chất.',
    true,
    'active',
    3,
    'loom',
    'https://www.loom.com/embed/3f892b85428444bb8251c30d82c1b9c4?hide_owner=true&hide_share=true&hide_title=true&hideEmbedTopBar=true',
    false,
    now()
  ),
  (
    'tvt-free-secret-gifts-lesson-04',
    'tvt-free-secret-gifts-student',
    'tvt-free-secret-gifts',
    'Kĩ năng đặt mục tiêu & theo đuổi mục tiêu',
    'Đang cập nhật',
    '04',
    'https://manhsandbox.wistia.com/medias/zlpeni13pq',
    '',
    '',
    'Bài học giúp học sinh biết đặt mục tiêu học tập rõ ràng và theo đuổi đến cùng.',
    true,
    'active',
    4,
    'wistia',
    'https://fast.wistia.net/embed/iframe/zlpeni13pq?videoFoam=true',
    false,
    now()
  ),
  (
    'tvt-free-secret-gifts-lesson-05',
    'tvt-free-secret-gifts-student',
    'tvt-free-secret-gifts',
    'Bí quyết đạt điểm thi tối đa P1',
    'Đang cập nhật',
    '05',
    'https://manhsandbox.wistia.com/medias/0nwzid1068',
    '',
    '',
    'Phần 1 về cách chuẩn bị bài, ôn tập và tiếp cận kỳ thi chủ động.',
    true,
    'active',
    5,
    'wistia',
    'https://fast.wistia.net/embed/iframe/0nwzid1068?videoFoam=true',
    false,
    now()
  ),
  (
    'tvt-free-secret-gifts-lesson-06',
    'tvt-free-secret-gifts-student',
    'tvt-free-secret-gifts',
    'Bí quyết đạt điểm thi tối đa P2',
    'Đang cập nhật',
    '06',
    'https://manhsandbox.wistia.com/medias/x1cev69hln',
    '',
    '',
    'Phần 2 về cách học, luyện tập và xử lý bài thi theo phương pháp rõ ràng.',
    true,
    'active',
    6,
    'wistia',
    'https://fast.wistia.net/embed/iframe/x1cev69hln?videoFoam=true',
    false,
    now()
  ),
  (
    'tvt-free-secret-gifts-lesson-07',
    'tvt-free-secret-gifts-student',
    'tvt-free-secret-gifts',
    'Bí quyết đạt điểm thi tối đa P3',
    'Đang cập nhật',
    '07',
    'https://manhsandbox.wistia.com/medias/pk0nm3xlu0',
    '',
    '',
    'Phần 3 giúp học sinh củng cố tư duy ôn thi và sự tự tin.',
    true,
    'active',
    7,
    'wistia',
    'https://fast.wistia.net/embed/iframe/pk0nm3xlu0?videoFoam=true',
    false,
    now()
  ),
  (
    'tvt-free-secret-gifts-lesson-08',
    'tvt-free-secret-gifts-story',
    'tvt-free-secret-gifts',
    'Thầy Vinh từ MẤT GỐC TOÁN trở thành học sinh giỏi TOP ĐẦU!',
    'Đang cập nhật',
    '08',
    'https://manhsandbox.wistia.com/medias/pz4tj8147w',
    '',
    '/materials/9-buoc-hoc-toan',
    'Câu chuyện của Thầy Vinh và 9 bước học Toán hiệu quả từ mất gốc đến tiến bộ thực chất.',
    true,
    'active',
    8,
    'wistia',
    'https://fast.wistia.net/embed/iframe/pz4tj8147w?videoFoam=true',
    false,
    now()
  )
on conflict (id) do update set
  section_id = excluded.section_id,
  course_id = excluded.course_id,
  title = excluded.title,
  duration = excluded.duration,
  label = excluded.label,
  src = excluded.src,
  thumb = excluded.thumb,
  register_url = excluded.register_url,
  intro = excluded.intro,
  is_important = excluded.is_important,
  status = excluded.status,
  sort_order = excluded.sort_order,
  provider_type = excluded.provider_type,
  embed_url = excluded.embed_url,
  download_enabled = excluded.download_enabled,
  updated_at = now();

-- Preserve manually added records but keep unsupported extras out of the
-- published course. Archiving is reversible and is scoped to this course.
update public.elearning_lessons
set status = 'archived', updated_at = now()
where course_id = 'tvt-free-secret-gifts'
  and id not in (
    'tvt-free-secret-gifts-lesson-01',
    'tvt-free-secret-gifts-lesson-02',
    'tvt-free-secret-gifts-lesson-03',
    'tvt-free-secret-gifts-lesson-04',
    'tvt-free-secret-gifts-lesson-05',
    'tvt-free-secret-gifts-lesson-06',
    'tvt-free-secret-gifts-lesson-07',
    'tvt-free-secret-gifts-lesson-08'
  )
  and status <> 'archived';

update public.elearning_sections
set status = 'archived', updated_at = now()
where course_id = 'tvt-free-secret-gifts'
  and id not in (
    'tvt-free-secret-gifts-parent',
    'tvt-free-secret-gifts-student',
    'tvt-free-secret-gifts-story'
  )
  and status <> 'archived';

notify pgrst, 'reload schema';
