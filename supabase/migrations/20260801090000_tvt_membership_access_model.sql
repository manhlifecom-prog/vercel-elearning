-- Thầy Vinh Toán membership access model.
-- Additive and fail-closed: every existing course stays private and paid until
-- an administrator explicitly publishes it as free_membership/public.

alter table public.elearning_profiles
  add column if not exists tenant_key text not null default 'thay-vinh-toan';

alter table public.elearning_courses
  add column if not exists tenant_key text not null default 'thay-vinh-toan',
  add column if not exists access_model text not null default 'paid_entitlement',
  add column if not exists catalog_visibility text not null default 'private',
  add column if not exists sales_url text not null default '';

alter table public.elearning_enrollments
  add column if not exists tenant_key text not null default 'thay-vinh-toan',
  add column if not exists entitlement_basis text not null default 'legacy',
  add column if not exists payment_evidence_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'elearning_profiles_tvt_tenant_check'
      and conrelid = 'public.elearning_profiles'::regclass
  ) then
    alter table public.elearning_profiles
      add constraint elearning_profiles_tvt_tenant_check
      check (tenant_key = 'thay-vinh-toan');
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'elearning_courses_tvt_tenant_check'
      and conrelid = 'public.elearning_courses'::regclass
  ) then
    alter table public.elearning_courses
      add constraint elearning_courses_tvt_tenant_check
      check (tenant_key = 'thay-vinh-toan');
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'elearning_courses_access_model_check'
      and conrelid = 'public.elearning_courses'::regclass
  ) then
    alter table public.elearning_courses
      add constraint elearning_courses_access_model_check
      check (access_model in ('free_membership', 'paid_entitlement'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'elearning_courses_catalog_visibility_check'
      and conrelid = 'public.elearning_courses'::regclass
  ) then
    alter table public.elearning_courses
      add constraint elearning_courses_catalog_visibility_check
      check (catalog_visibility in ('public', 'private'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'elearning_enrollments_tvt_tenant_check'
      and conrelid = 'public.elearning_enrollments'::regclass
  ) then
    alter table public.elearning_enrollments
      add constraint elearning_enrollments_tvt_tenant_check
      check (tenant_key = 'thay-vinh-toan');
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'elearning_enrollments_entitlement_basis_check'
      and conrelid = 'public.elearning_enrollments'::regclass
  ) then
    alter table public.elearning_enrollments
      add constraint elearning_enrollments_entitlement_basis_check
      check (entitlement_basis in ('legacy', 'free_membership', 'verified_payment', 'admin_manual'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'elearning_verified_payment_evidence_check'
      and conrelid = 'public.elearning_enrollments'::regclass
  ) then
    alter table public.elearning_enrollments
      add constraint elearning_verified_payment_evidence_check
      check (entitlement_basis <> 'verified_payment' or payment_evidence_id is not null);
  end if;
end
$$;

create index if not exists elearning_courses_public_catalog_idx
  on public.elearning_courses (tenant_key, catalog_visibility, access_model, sort_order)
  where status = 'active';

create index if not exists elearning_enrollments_payment_evidence_idx
  on public.elearning_enrollments (payment_evidence_id)
  where payment_evidence_id is not null;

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

  if v_access_model = 'paid_entitlement'
    and new.entitlement_basis not in ('legacy', 'verified_payment', 'admin_manual')
  then
    raise exception 'Paid course requires a verified or explicit admin entitlement.';
  end if;

  if new.entitlement_basis = 'verified_payment' and new.payment_evidence_id is null then
    raise exception 'Verified payment entitlement requires payment evidence.';
  end if;

  if v_access_model = 'free_membership' and new.entitlement_basis = 'verified_payment' then
    raise exception 'Free membership course cannot be granted as a paid entitlement.';
  end if;

  return new;
end;
$$;

drop trigger if exists guard_tvt_elearning_entitlement on public.elearning_enrollments;
create trigger guard_tvt_elearning_entitlement
before insert or update of course_id, entitlement_basis, payment_evidence_id
on public.elearning_enrollments
for each row execute function public.guard_tvt_elearning_entitlement();

revoke all on function public.guard_tvt_elearning_entitlement()
  from public, anon, authenticated;

notify pgrst, 'reload schema';

