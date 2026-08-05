-- Member lifecycle for CRM provisioning, timed access and one active student session.

alter table public.elearning_profiles
  add column if not exists crm_student_id text,
  add column if not exists phone text,
  add column if not exists current_grade integer,
  add column if not exists account_source text not null default 'manual',
  add column if not exists approved_at timestamptz,
  add column if not exists approved_by text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'elearning_profiles_current_grade_check'
      and conrelid = 'public.elearning_profiles'::regclass
  ) then
    alter table public.elearning_profiles
      add constraint elearning_profiles_current_grade_check
      check (current_grade is null or current_grade between 1 and 12);
  end if;
end $$;

create unique index if not exists elearning_profiles_crm_student_unique
  on public.elearning_profiles (crm_student_id)
  where crm_student_id is not null and crm_student_id <> '';

alter table public.elearning_enrollments
  add column if not exists access_starts_at timestamptz not null default now(),
  add column if not exists access_expires_at timestamptz,
  add column if not exists access_days integer,
  add column if not exists activation_source text not null default 'manual',
  add column if not exists crm_order_id text,
  add column if not exists granted_by text,
  add column if not exists note text not null default '',
  add column if not exists last_synced_at timestamptz;

create index if not exists elearning_enrollments_access_window_idx
  on public.elearning_enrollments (user_id, status, access_expires_at);
create index if not exists elearning_enrollments_crm_order_idx
  on public.elearning_enrollments (crm_order_id)
  where crm_order_id is not null and crm_order_id <> '';

create table if not exists public.elearning_active_sessions (
  user_id uuid primary key references public.elearning_profiles(id) on delete cascade,
  session_id uuid not null unique,
  expires_at timestamptz not null,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists elearning_active_sessions_expiry_idx
  on public.elearning_active_sessions (expires_at);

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

create index if not exists elearning_access_events_user_created_idx
  on public.elearning_access_events (user_id, created_at desc);
create index if not exists elearning_access_events_email_created_idx
  on public.elearning_access_events (email, created_at desc);

alter table public.elearning_active_sessions enable row level security;
alter table public.elearning_access_events enable row level security;

-- Replace learner read policies so an expired enrollment cannot read course data.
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

revoke all on public.elearning_active_sessions from anon, authenticated;
revoke all on public.elearning_access_events from anon, authenticated;

