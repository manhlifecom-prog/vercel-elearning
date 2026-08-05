-- Enforce the Thầy Vinh Toán entitlement boundary in both writes and direct
-- authenticated reads. Legacy and explicit admin grants remain compatible;
-- a free-membership grant never opens a paid course, and verified payment
-- never masquerades as a free-membership grant.

create or replace function public.tvt_elearning_entitlement_matches(
  p_access_model text,
  p_entitlement_basis text
)
returns boolean
language sql
immutable
parallel safe
as $$
  select case p_access_model
    when 'free_membership' then
      p_entitlement_basis in ('free_membership', 'admin_manual', 'legacy')
    when 'paid_entitlement' then
      p_entitlement_basis in ('verified_payment', 'admin_manual', 'legacy')
    else false
  end;
$$;

revoke all on function public.tvt_elearning_entitlement_matches(text, text)
  from public, anon;
grant execute on function public.tvt_elearning_entitlement_matches(text, text)
  to authenticated;

-- The enrollment policy cannot read elearning_courses directly because the
-- course policy itself reads enrollments. This narrow security-definer lookup
-- breaks that RLS recursion while exposing only a boolean access decision.
create or replace function public.tvt_elearning_entitlement_matches_course(
  p_course_id text,
  p_entitlement_basis text
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.elearning_courses course
    where course.id = p_course_id
      and course.tenant_key = 'thay-vinh-toan'
      and course.status = 'active'
      and public.tvt_elearning_entitlement_matches(
        course.access_model,
        p_entitlement_basis
      )
  );
$$;

revoke all on function public.tvt_elearning_entitlement_matches_course(text, text)
  from public, anon;
grant execute on function public.tvt_elearning_entitlement_matches_course(text, text)
  to authenticated;

create or replace function public.guard_tvt_elearning_entitlement()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_access_model text;
begin
  select course.access_model
  into v_access_model
  from public.elearning_courses course
  where course.id = new.course_id
    and course.tenant_key = 'thay-vinh-toan';

  if v_access_model is null then
    raise exception 'Course is outside the Thay Vinh Toan membership tenant.';
  end if;

  if not public.tvt_elearning_entitlement_matches(
    v_access_model,
    new.entitlement_basis
  ) then
    raise exception 'Enrollment entitlement does not match the course access model.';
  end if;

  if new.entitlement_basis = 'verified_payment'
    and new.payment_evidence_id is null
  then
    raise exception 'Verified payment entitlement requires payment evidence.';
  end if;

  return new;
end;
$$;

drop trigger if exists guard_tvt_elearning_entitlement
  on public.elearning_enrollments;
create trigger guard_tvt_elearning_entitlement
before insert or update of course_id, entitlement_basis, payment_evidence_id
on public.elearning_enrollments
for each row execute function public.guard_tvt_elearning_entitlement();

revoke all on function public.guard_tvt_elearning_entitlement()
  from public, anon, authenticated;

drop policy if exists "courses_select_enrolled" on public.elearning_courses;
create policy "courses_select_enrolled"
on public.elearning_courses for select
to authenticated
using (
  tenant_key = 'thay-vinh-toan'
  and status = 'active'
  and public.is_active_tvt_elearning_identity()
  and exists (
    select 1
    from public.elearning_enrollments enrollment
    where enrollment.course_id = elearning_courses.id
      and enrollment.tenant_key = 'thay-vinh-toan'
      and enrollment.status = 'active'
      and enrollment.access_starts_at <= now()
      and (
        enrollment.access_expires_at is null
        or enrollment.access_expires_at > now()
      )
      and public.tvt_elearning_entitlement_matches(
        elearning_courses.access_model,
        enrollment.entitlement_basis
      )
      and (
        enrollment.user_id = (select auth.uid())
        or enrollment.email = (
          select profile.email
          from public.elearning_profiles profile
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
    join public.elearning_enrollments enrollment
      on enrollment.course_id = course.id
    where course.id = elearning_sections.course_id
      and course.tenant_key = 'thay-vinh-toan'
      and course.status = 'active'
      and enrollment.tenant_key = 'thay-vinh-toan'
      and enrollment.status = 'active'
      and enrollment.access_starts_at <= now()
      and (
        enrollment.access_expires_at is null
        or enrollment.access_expires_at > now()
      )
      and public.tvt_elearning_entitlement_matches(
        course.access_model,
        enrollment.entitlement_basis
      )
      and (
        enrollment.user_id = (select auth.uid())
        or enrollment.email = (
          select profile.email
          from public.elearning_profiles profile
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
    join public.elearning_enrollments enrollment
      on enrollment.course_id = course.id
    where course.id = elearning_lessons.course_id
      and course.tenant_key = 'thay-vinh-toan'
      and course.status = 'active'
      and enrollment.tenant_key = 'thay-vinh-toan'
      and enrollment.status = 'active'
      and enrollment.access_starts_at <= now()
      and (
        enrollment.access_expires_at is null
        or enrollment.access_expires_at > now()
      )
      and public.tvt_elearning_entitlement_matches(
        course.access_model,
        enrollment.entitlement_basis
      )
      and (
        enrollment.user_id = (select auth.uid())
        or enrollment.email = (
          select profile.email
          from public.elearning_profiles profile
          where profile.id = (select auth.uid())
            and profile.status = 'active'
            and profile.tenant_key = 'thay-vinh-toan'
        )
      )
  )
);

drop policy if exists "video_assets_select_enrolled"
  on public.elearning_video_assets;
create policy "video_assets_select_enrolled"
on public.elearning_video_assets for select
to authenticated
using (
  public.is_active_tvt_elearning_identity()
  and exists (
    select 1
    from public.elearning_courses course
    join public.elearning_enrollments enrollment
      on enrollment.course_id = course.id
    where course.id = elearning_video_assets.course_id
      and course.tenant_key = 'thay-vinh-toan'
      and course.status = 'active'
      and enrollment.tenant_key = 'thay-vinh-toan'
      and enrollment.status = 'active'
      and enrollment.access_starts_at <= now()
      and (
        enrollment.access_expires_at is null
        or enrollment.access_expires_at > now()
      )
      and public.tvt_elearning_entitlement_matches(
        course.access_model,
        enrollment.entitlement_basis
      )
      and (
        enrollment.user_id = (select auth.uid())
        or enrollment.email = (
          select profile.email
          from public.elearning_profiles profile
          where profile.id = (select auth.uid())
            and profile.status = 'active'
            and profile.tenant_key = 'thay-vinh-toan'
        )
      )
  )
);

drop policy if exists "enrollments_select_own"
  on public.elearning_enrollments;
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
      select profile.email
      from public.elearning_profiles profile
      where profile.id = (select auth.uid())
        and profile.status = 'active'
        and profile.tenant_key = 'thay-vinh-toan'
    )
  )
  and public.tvt_elearning_entitlement_matches_course(
    course_id,
    entitlement_basis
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
    select 1
    from public.elearning_courses course
    join public.elearning_enrollments enrollment
      on enrollment.course_id = course.id
    where course.id = elearning_progress.course_id
      and course.tenant_key = 'thay-vinh-toan'
      and course.status = 'active'
      and enrollment.tenant_key = 'thay-vinh-toan'
      and enrollment.status = 'active'
      and enrollment.access_starts_at <= now()
      and (
        enrollment.access_expires_at is null
        or enrollment.access_expires_at > now()
      )
      and public.tvt_elearning_entitlement_matches(
        course.access_model,
        enrollment.entitlement_basis
      )
      and (
        enrollment.user_id = (select auth.uid())
        or enrollment.email = (
          select profile.email
          from public.elearning_profiles profile
          where profile.id = (select auth.uid())
            and profile.status = 'active'
            and profile.tenant_key = 'thay-vinh-toan'
        )
      )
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
    select 1
    from public.elearning_courses course
    join public.elearning_enrollments enrollment
      on enrollment.course_id = course.id
    where course.id = elearning_progress.course_id
      and course.tenant_key = 'thay-vinh-toan'
      and course.status = 'active'
      and enrollment.tenant_key = 'thay-vinh-toan'
      and enrollment.status = 'active'
      and enrollment.access_starts_at <= now()
      and (
        enrollment.access_expires_at is null
        or enrollment.access_expires_at > now()
      )
      and public.tvt_elearning_entitlement_matches(
        course.access_model,
        enrollment.entitlement_basis
      )
      and (
        enrollment.user_id = (select auth.uid())
        or enrollment.email = (
          select profile.email
          from public.elearning_profiles profile
          where profile.id = (select auth.uid())
            and profile.status = 'active'
            and profile.tenant_key = 'thay-vinh-toan'
        )
      )
  )
);

drop policy if exists "progress_update_own" on public.elearning_progress;
create policy "progress_update_own"
on public.elearning_progress for update
to authenticated
using (
  (select auth.uid()) = user_id
  and public.is_active_tvt_elearning_identity()
  and exists (
    select 1
    from public.elearning_courses course
    join public.elearning_enrollments enrollment
      on enrollment.course_id = course.id
    where course.id = elearning_progress.course_id
      and course.tenant_key = 'thay-vinh-toan'
      and course.status = 'active'
      and enrollment.tenant_key = 'thay-vinh-toan'
      and enrollment.status = 'active'
      and enrollment.access_starts_at <= now()
      and (
        enrollment.access_expires_at is null
        or enrollment.access_expires_at > now()
      )
      and public.tvt_elearning_entitlement_matches(
        course.access_model,
        enrollment.entitlement_basis
      )
      and (
        enrollment.user_id = (select auth.uid())
        or enrollment.email = (
          select profile.email
          from public.elearning_profiles profile
          where profile.id = (select auth.uid())
            and profile.status = 'active'
            and profile.tenant_key = 'thay-vinh-toan'
        )
      )
  )
)
with check (
  (select auth.uid()) = user_id
  and public.is_active_tvt_elearning_identity()
  and exists (
    select 1
    from public.elearning_courses course
    join public.elearning_enrollments enrollment
      on enrollment.course_id = course.id
    where course.id = elearning_progress.course_id
      and course.tenant_key = 'thay-vinh-toan'
      and course.status = 'active'
      and enrollment.tenant_key = 'thay-vinh-toan'
      and enrollment.status = 'active'
      and enrollment.access_starts_at <= now()
      and (
        enrollment.access_expires_at is null
        or enrollment.access_expires_at > now()
      )
      and public.tvt_elearning_entitlement_matches(
        course.access_model,
        enrollment.entitlement_basis
      )
      and (
        enrollment.user_id = (select auth.uid())
        or enrollment.email = (
          select profile.email
          from public.elearning_profiles profile
          where profile.id = (select auth.uid())
            and profile.status = 'active'
            and profile.tenant_key = 'thay-vinh-toan'
        )
      )
  )
);

notify pgrst, 'reload schema';
