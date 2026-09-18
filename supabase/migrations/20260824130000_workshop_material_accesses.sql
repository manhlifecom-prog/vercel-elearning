create extension if not exists pgcrypto;

create table if not exists public.workshop_material_accesses (
  id uuid primary key default gen_random_uuid(),
  project_id text not null,
  run_key text not null,
  workshop_id text not null default '',
  flow_id text not null default '',
  cycle_date date,
  short_id text not null unique check (short_id ~ '^[1-9A-HJ-NP-Za-km-z]{12}$'),
  course_id text not null references public.elearning_courses(id) on delete restrict,
  kind text not null default 'production' check (kind in ('production', 'preview')),
  status text not null default 'pending' check (status in ('pending', 'active', 'expired', 'revoked')),
  manifest_json jsonb,
  activated_at timestamptz,
  expires_at timestamptz,
  first_sent_job_id text not null default '',
  idempotency_key text not null unique,
  activation_key text,
  revoke_key text,
  revision integer not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists workshop_material_accesses_run_unique
  on public.workshop_material_accesses(project_id, run_key)
  where kind = 'production';

create index if not exists workshop_material_accesses_expiry_idx
  on public.workshop_material_accesses(status, expires_at)
  where status = 'active';

create index if not exists workshop_material_accesses_course_idx
  on public.workshop_material_accesses(course_id);

alter table public.workshop_material_accesses enable row level security;
revoke all on public.workshop_material_accesses from anon, authenticated;

comment on table public.workshop_material_accesses is
  'Opaque no-login workshop material links. Service-role only; there is intentionally no list API.';
