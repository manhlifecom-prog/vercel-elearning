-- Fail closed for suspended, expired, unenrolled, and cross-tenant identities.
-- Application code uses the service role only after its own entitlement checks;
-- these policies protect direct authenticated Supabase reads and progress writes.

create or replace function public.is_active_tvt_elearning_identity()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.elearning_profiles profile
    where profile.id = (select auth.uid())
      and profile.status = 'active'
      and profile.tenant_key = 'thay-vinh-toan'
  );
$$;

revoke all on function public.is_active_tvt_elearning_identity() from public, anon;
grant execute on function public.is_active_tvt_elearning_identity() to authenticated;

drop policy if exists "profiles_select_own" on public.elearning_profiles;
create policy "profiles_select_own"
on public.elearning_profiles for select
to authenticated
using (
  (select auth.uid()) = id
  and tenant_key = 'thay-vinh-toan'
);

drop policy if exists "courses_select_enrolled" on public.elearning_courses;
create policy "courses_select_enrolled"
on public.elearning_courses for select
to authenticated
using (
  tenant_key = 'thay-vinh-toan'
  and status = 'active'
  and public.is_active_tvt_elearning_identity()
  and exists (
    select 1 from public.elearning_enrollments enrollment
    where enrollment.course_id = elearning_courses.id
      and enrollment.tenant_key = 'thay-vinh-toan'
      and enrollment.status = 'active'
      and enrollment.access_starts_at <= now()
      and (enrollment.access_expires_at is null or enrollment.access_expires_at > now())
      and (
        enrollment.user_id = (select auth.uid())
        or enrollment.email = (
          select profile.email from public.elearning_profiles profile
          where profile.id = (select auth.uid())
            and profile.status = 'active'
            and profile.tenant_key = 'thay-vinh-toan'
        )
      )
  )
);

drop policy if exists "sections_select_enrolled" on public.elearning_sections;
create policy "sections_select_enrolled"
on public.elearning_sections for select
to authenticated
using (
  status = 'active'
  and public.is_active_tvt_elearning_identity()
  and exists (
    select 1
    from public.elearning_courses course
    join public.elearning_enrollments enrollment on enrollment.course_id = course.id
    where course.id = elearning_sections.course_id
      and course.tenant_key = 'thay-vinh-toan'
      and course.status = 'active'
      and enrollment.tenant_key = 'thay-vinh-toan'
      and enrollment.status = 'active'
      and enrollment.access_starts_at <= now()
      and (enrollment.access_expires_at is null or enrollment.access_expires_at > now())
      and (
        enrollment.user_id = (select auth.uid())
        or enrollment.email = (
          select profile.email from public.elearning_profiles profile
          where profile.id = (select auth.uid())
            and profile.status = 'active'
            and profile.tenant_key = 'thay-vinh-toan'
        )
      )
  )
);

drop policy if exists "lessons_select_enrolled" on public.elearning_lessons;
create policy "lessons_select_enrolled"
on public.elearning_lessons for select
to authenticated
using (
  status = 'active'
  and public.is_active_tvt_elearning_identity()
  and exists (
    select 1
    from public.elearning_courses course
    join public.elearning_enrollments enrollment on enrollment.course_id = course.id
    where course.id = elearning_lessons.course_id
      and course.tenant_key = 'thay-vinh-toan'
      and course.status = 'active'
      and enrollment.tenant_key = 'thay-vinh-toan'
      and enrollment.status = 'active'
      and enrollment.access_starts_at <= now()
      and (enrollment.access_expires_at is null or enrollment.access_expires_at > now())
      and (
        enrollment.user_id = (select auth.uid())
        or enrollment.email = (
          select profile.email from public.elearning_profiles profile
          where profile.id = (select auth.uid())
            and profile.status = 'active'
            and profile.tenant_key = 'thay-vinh-toan'
        )
      )
  )
);

drop policy if exists "video_assets_select_enrolled" on public.elearning_video_assets;
create policy "video_assets_select_enrolled"
on public.elearning_video_assets for select
to authenticated
using (
  public.is_active_tvt_elearning_identity()
  and exists (
    select 1
    from public.elearning_courses course
    join public.elearning_enrollments enrollment on enrollment.course_id = course.id
    where course.id = elearning_video_assets.course_id
      and course.tenant_key = 'thay-vinh-toan'
      and course.status = 'active'
      and enrollment.tenant_key = 'thay-vinh-toan'
      and enrollment.status = 'active'
      and enrollment.access_starts_at <= now()
      and (enrollment.access_expires_at is null or enrollment.access_expires_at > now())
      and (
        enrollment.user_id = (select auth.uid())
        or enrollment.email = (
          select profile.email from public.elearning_profiles profile
          where profile.id = (select auth.uid())
            and profile.status = 'active'
            and profile.tenant_key = 'thay-vinh-toan'
        )
      )
  )
);

drop policy if exists "enrollments_select_own" on public.elearning_enrollments;
create policy "enrollments_select_own"
on public.elearning_enrollments for select
to authenticated
using (
  tenant_key = 'thay-vinh-toan'
  and status = 'active'
  and access_starts_at <= now()
  and (access_expires_at is null or access_expires_at > now())
  and public.is_active_tvt_elearning_identity()
  and (
    user_id = (select auth.uid())
    or email = (
      select profile.email from public.elearning_profiles profile
      where profile.id = (select auth.uid())
        and profile.status = 'active'
        and profile.tenant_key = 'thay-vinh-toan'
    )
  )
);

drop policy if exists "progress_select_own" on public.elearning_progress;
create policy "progress_select_own"
on public.elearning_progress for select
to authenticated
using (
  (select auth.uid()) = user_id
  and public.is_active_tvt_elearning_identity()
  and exists (
    select 1 from public.elearning_enrollments enrollment
    where enrollment.course_id = elearning_progress.course_id
      and enrollment.tenant_key = 'thay-vinh-toan'
      and enrollment.status = 'active'
      and enrollment.access_starts_at <= now()
      and (enrollment.access_expires_at is null or enrollment.access_expires_at > now())
      and (enrollment.user_id = (select auth.uid()) or enrollment.email = (
        select profile.email from public.elearning_profiles profile
        where profile.id = (select auth.uid())
          and profile.status = 'active'
          and profile.tenant_key = 'thay-vinh-toan'
      ))
  )
);

drop policy if exists "progress_insert_own" on public.elearning_progress;
create policy "progress_insert_own"
on public.elearning_progress for insert
to authenticated
with check (
  (select auth.uid()) = user_id
  and public.is_active_tvt_elearning_identity()
  and exists (
    select 1 from public.elearning_enrollments enrollment
    where enrollment.course_id = elearning_progress.course_id
      and enrollment.tenant_key = 'thay-vinh-toan'
      and enrollment.status = 'active'
      and enrollment.access_starts_at <= now()
      and (enrollment.access_expires_at is null or enrollment.access_expires_at > now())
      and enrollment.user_id = (select auth.uid())
  )
);

drop policy if exists "progress_update_own" on public.elearning_progress;
create policy "progress_update_own"
on public.elearning_progress for update
to authenticated
using ((select auth.uid()) = user_id and public.is_active_tvt_elearning_identity())
with check (
  (select auth.uid()) = user_id
  and public.is_active_tvt_elearning_identity()
  and exists (
    select 1 from public.elearning_enrollments enrollment
    where enrollment.course_id = elearning_progress.course_id
      and enrollment.tenant_key = 'thay-vinh-toan'
      and enrollment.status = 'active'
      and enrollment.access_starts_at <= now()
      and (enrollment.access_expires_at is null or enrollment.access_expires_at > now())
      and enrollment.user_id = (select auth.uid())
  )
);

notify pgrst, 'reload schema';
