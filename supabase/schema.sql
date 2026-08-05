create extension if not exists citext;
create extension if not exists pgcrypto;

create table if not exists public.elearning_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email citext unique not null,
  full_name text,
  role text not null default 'student' check (role in ('admin', 'student')),
  status text not null default 'active' check (status in ('active', 'inactive', 'archived', 'draft')),
  crm_student_id text,
  phone text,
  current_grade integer check (current_grade is null or current_grade between 1 and 12),
  account_source text not null default 'manual',
  approved_at timestamptz,
  approved_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.elearning_courses (
  id text primary key,
  title text not null,
  subtitle text not null default '',
  description text not null default '',
  cover_url text not null default '',
  status text not null default 'active' check (status in ('active', 'draft', 'archived', 'inactive')),
  sort_order integer not null default 0,
  lesson_count integer not null default 0,
  active_lesson_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.elearning_sections (
  id text primary key,
  course_id text not null references public.elearning_courses(id) on delete cascade,
  title text not null,
  description text not null default '',
  status text not null default 'active' check (status in ('active', 'draft', 'archived', 'inactive')),
  sort_order integer not null default 0,
  total_duration text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.elearning_lessons (
  id text primary key,
  section_id text not null references public.elearning_sections(id) on delete cascade,
  course_id text not null references public.elearning_courses(id) on delete cascade,
  title text not null,
  duration text not null default '',
  label text not null default '',
  src text not null default '',
  thumb text not null default '',
  register_url text not null default '',
  intro text not null default '',
  is_important boolean not null default false,
  status text not null default 'active' check (status in ('active', 'draft', 'archived', 'inactive')),
  sort_order integer not null default 0,
  provider_type text not null default '',
  embed_url text not null default '',
  video_asset_id uuid,
  download_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.elearning_video_assets (
  id uuid primary key default gen_random_uuid(),
  course_id text not null references public.elearning_courses(id) on delete cascade,
  section_id text references public.elearning_sections(id) on delete set null,
  lesson_id text references public.elearning_lessons(id) on delete set null,
  title text not null,
  source_type text not null default 'r2_stream' check (source_type in ('r2_stream', 'external')),
  r2_key text not null default '',
  stream_uid text not null default '',
  stream_status text not null default 'uploading' check (stream_status in ('uploading', 'processing', 'ready', 'error')),
  stream_playback_url text not null default '',
  thumbnail_url text not null default '',
  original_filename text not null default '',
  size_bytes bigint not null default 0,
  mime_type text not null default '',
  download_enabled boolean not null default false,
  error_message text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1 from information_schema.table_constraints
    where constraint_name = 'lessons_video_asset_id_fkey'
      and table_schema = 'public'
      and table_name = 'elearning_lessons'
  ) then
    alter table public.elearning_lessons
      add constraint lessons_video_asset_id_fkey
      foreign key (video_asset_id)
      references public.elearning_video_assets(id)
      on delete set null;
  end if;
end $$;

create table if not exists public.elearning_enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.elearning_profiles(id) on delete cascade,
  email citext not null,
  course_id text not null references public.elearning_courses(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'draft', 'archived', 'inactive')),
  access_starts_at timestamptz not null default now(),
  access_expires_at timestamptz,
  access_days integer,
  activation_source text not null default 'manual',
  crm_order_id text,
  granted_by text,
  note text not null default '',
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (email, course_id)
);

create table if not exists public.elearning_active_sessions (
  user_id uuid primary key references public.elearning_profiles(id) on delete cascade,
  session_id uuid not null unique,
  expires_at timestamptz not null,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.elearning_access_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.elearning_profiles(id) on delete set null,
  email citext not null,
  action text not null,
  actor_source text not null default 'admin',
  actor_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.elearning_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.elearning_profiles(id) on delete cascade,
  course_id text not null references public.elearning_courses(id) on delete cascade,
  lesson_id text not null references public.elearning_lessons(id) on delete cascade,
  status text not null default 'in_progress' check (status in ('in_progress', 'completed')),
  watch_seconds integer not null default 0,
  completed_at timestamptz,
  last_watched_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, course_id, lesson_id)
);

create index if not exists profiles_email_idx on public.elearning_profiles(email);
create index if not exists profiles_role_status_idx on public.elearning_profiles(role, status);
create index if not exists courses_status_sort_idx on public.elearning_courses(status, sort_order);
create index if not exists sections_course_sort_idx on public.elearning_sections(course_id, status, sort_order);
create index if not exists lessons_course_section_sort_idx on public.elearning_lessons(course_id, section_id, status, sort_order);
create index if not exists video_assets_course_status_idx on public.elearning_video_assets(course_id, stream_status, created_at desc);
create index if not exists video_assets_lesson_idx on public.elearning_video_assets(lesson_id);
create index if not exists enrollments_user_course_idx on public.elearning_enrollments(user_id, course_id, status);
create index if not exists enrollments_email_course_idx on public.elearning_enrollments(email, course_id, status);
create unique index if not exists elearning_profiles_crm_student_unique on public.elearning_profiles(crm_student_id) where crm_student_id is not null and crm_student_id <> '';
create index if not exists elearning_enrollments_access_window_idx on public.elearning_enrollments(user_id, status, access_expires_at);
create index if not exists elearning_enrollments_crm_order_idx on public.elearning_enrollments(crm_order_id) where crm_order_id is not null and crm_order_id <> '';
create index if not exists elearning_active_sessions_expiry_idx on public.elearning_active_sessions(expires_at);
create index if not exists elearning_access_events_user_created_idx on public.elearning_access_events(user_id, created_at desc);
create index if not exists progress_user_course_idx on public.elearning_progress(user_id, course_id, updated_at desc);

create or replace function public.handle_new_elearning_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.elearning_profiles (id, email, full_name, role, status)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'name', new.email),
    coalesce(new.raw_app_meta_data ->> 'role', 'student'),
    'active'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_elearning_user() from public, anon, authenticated;

drop trigger if exists on_elearning_auth_user_created on auth.users;
create trigger on_elearning_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_elearning_user();

alter table public.elearning_profiles enable row level security;
alter table public.elearning_courses enable row level security;
alter table public.elearning_sections enable row level security;
alter table public.elearning_lessons enable row level security;
alter table public.elearning_video_assets enable row level security;
alter table public.elearning_enrollments enable row level security;
alter table public.elearning_progress enable row level security;
alter table public.elearning_active_sessions enable row level security;
alter table public.elearning_access_events enable row level security;

drop policy if exists "profiles_select_own" on public.elearning_profiles;
create policy "profiles_select_own"
on public.elearning_profiles for select
to authenticated
using ((select auth.uid()) = id);

drop policy if exists "profiles_update_own_name" on public.elearning_profiles;
create policy "profiles_update_own_name"
on public.elearning_profiles for update
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

drop policy if exists "courses_select_enrolled" on public.elearning_courses;
create policy "courses_select_enrolled"
on public.elearning_courses for select
to authenticated
using (
  status = 'active'
  and exists (
    select 1 from public.elearning_enrollments e
    where e.course_id = elearning_courses.id
      and e.status = 'active'
      and e.access_starts_at <= now()
      and (e.access_expires_at is null or e.access_expires_at > now())
      and (
        e.user_id = (select auth.uid())
        or e.email = (select p.email from public.elearning_profiles p where p.id = (select auth.uid()))
      )
  )
);

drop policy if exists "sections_select_enrolled" on public.elearning_sections;
create policy "sections_select_enrolled"
on public.elearning_sections for select
to authenticated
using (
  status = 'active'
  and exists (
    select 1 from public.elearning_enrollments e
    where e.course_id = elearning_sections.course_id
      and e.status = 'active'
      and e.access_starts_at <= now()
      and (e.access_expires_at is null or e.access_expires_at > now())
      and (
        e.user_id = (select auth.uid())
        or e.email = (select p.email from public.elearning_profiles p where p.id = (select auth.uid()))
      )
  )
);

drop policy if exists "lessons_select_enrolled" on public.elearning_lessons;
create policy "lessons_select_enrolled"
on public.elearning_lessons for select
to authenticated
using (
  status = 'active'
  and exists (
    select 1 from public.elearning_enrollments e
    where e.course_id = elearning_lessons.course_id
      and e.status = 'active'
      and e.access_starts_at <= now()
      and (e.access_expires_at is null or e.access_expires_at > now())
      and (
        e.user_id = (select auth.uid())
        or e.email = (select p.email from public.elearning_profiles p where p.id = (select auth.uid()))
      )
  )
);

drop policy if exists "video_assets_select_enrolled" on public.elearning_video_assets;
create policy "video_assets_select_enrolled"
on public.elearning_video_assets for select
to authenticated
using (
  exists (
    select 1 from public.elearning_enrollments e
    where e.course_id = elearning_video_assets.course_id
      and e.status = 'active'
      and e.access_starts_at <= now()
      and (e.access_expires_at is null or e.access_expires_at > now())
      and (
        e.user_id = (select auth.uid())
        or e.email = (select p.email from public.elearning_profiles p where p.id = (select auth.uid()))
      )
  )
);

drop policy if exists "enrollments_select_own" on public.elearning_enrollments;
create policy "enrollments_select_own"
on public.elearning_enrollments for select
to authenticated
using (
  status = 'active'
  and access_starts_at <= now()
  and (access_expires_at is null or access_expires_at > now())
  and (
    user_id = (select auth.uid())
    or email = (select p.email from public.elearning_profiles p where p.id = (select auth.uid()))
  )
);

drop policy if exists "progress_select_own" on public.elearning_progress;
create policy "progress_select_own"
on public.elearning_progress for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "progress_insert_own" on public.elearning_progress;
create policy "progress_insert_own"
on public.elearning_progress for insert
to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "progress_update_own" on public.elearning_progress;
create policy "progress_update_own"
on public.elearning_progress for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

grant usage on schema public to anon, authenticated;
grant select on public.elearning_profiles, public.elearning_courses, public.elearning_sections, public.elearning_lessons, public.elearning_video_assets, public.elearning_enrollments to authenticated;
grant select, insert, update on public.elearning_progress to authenticated;
