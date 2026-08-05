-- Additive, tenant-scoped lesson favorites for the authenticated TVT player.
-- This table is deliberately separate from CRM staff training favorites.

create table if not exists public.elearning_lesson_favorites (
  tenant_key text not null default 'thay-vinh-toan',
  user_id uuid not null references public.elearning_profiles(id) on delete cascade,
  course_id text not null references public.elearning_courses(id) on delete cascade,
  lesson_id text not null references public.elearning_lessons(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, course_id, lesson_id),
  constraint elearning_lesson_favorites_tenant_check check (tenant_key = 'thay-vinh-toan')
);

create index if not exists elearning_lesson_favorites_course_idx
  on public.elearning_lesson_favorites (user_id, course_id, created_at desc);

alter table public.elearning_lesson_favorites enable row level security;

drop policy if exists "elearning_lesson_favorites_select_own" on public.elearning_lesson_favorites;
create policy "elearning_lesson_favorites_select_own"
on public.elearning_lesson_favorites for select
to authenticated
using (
  user_id = (select auth.uid())
  and tenant_key = 'thay-vinh-toan'
  and public.tvt_elearning_entitlement_matches_course(course_id, user_id)
);

drop policy if exists "elearning_lesson_favorites_insert_own" on public.elearning_lesson_favorites;
create policy "elearning_lesson_favorites_insert_own"
on public.elearning_lesson_favorites for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and tenant_key = 'thay-vinh-toan'
  and public.tvt_elearning_entitlement_matches_course(course_id, user_id)
  and exists (
    select 1 from public.elearning_lessons lesson
    where lesson.id = lesson_id
      and lesson.course_id = course_id
      and lesson.status = 'active'
  )
);

drop policy if exists "elearning_lesson_favorites_delete_own" on public.elearning_lesson_favorites;
create policy "elearning_lesson_favorites_delete_own"
on public.elearning_lesson_favorites for delete
to authenticated
using (
  user_id = (select auth.uid())
  and tenant_key = 'thay-vinh-toan'
  and public.tvt_elearning_entitlement_matches_course(course_id, user_id)
);

grant select, insert, delete on public.elearning_lesson_favorites to authenticated;
