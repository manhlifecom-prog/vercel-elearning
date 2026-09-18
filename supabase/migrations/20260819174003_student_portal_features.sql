create table if not exists public.elearning_notifications (
  id uuid primary key default gen_random_uuid(),
  tenant_key text not null default 'thay-vinh-toan',
  user_id uuid references auth.users(id) on delete cascade,
  kind text not null default 'announcement',
  title text not null,
  body text not null default '',
  href text not null default '',
  event_key text,
  status text not null default 'published' check (status in ('draft', 'published', 'archived')),
  published_at timestamptz,
  expires_at timestamptz,
  created_by text not null default 'system',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists elearning_notifications_event_key_idx
  on public.elearning_notifications (tenant_key, event_key);
create index if not exists elearning_notifications_feed_idx
  on public.elearning_notifications (tenant_key, status, published_at desc);
create index if not exists elearning_notifications_user_idx
  on public.elearning_notifications (tenant_key, user_id, published_at desc);

create table if not exists public.elearning_notification_reads (
  notification_id uuid not null references public.elearning_notifications(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (notification_id, user_id)
);
create index if not exists elearning_notification_reads_user_idx
  on public.elearning_notification_reads (user_id, read_at desc);

alter table public.elearning_notifications enable row level security;
alter table public.elearning_notification_reads enable row level security;

drop policy if exists "students read visible notifications" on public.elearning_notifications;
create policy "students read visible notifications"
on public.elearning_notifications for select to authenticated
using (
  tenant_key = 'thay-vinh-toan'
  and status = 'published'
  and published_at is not null and published_at <= now()
  and (expires_at is null or expires_at > now())
  and (user_id is null or user_id = (select auth.uid()))
);

drop policy if exists "students read own notification receipts" on public.elearning_notification_reads;
create policy "students read own notification receipts"
on public.elearning_notification_reads for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "students create own notification receipts" on public.elearning_notification_reads;
create policy "students create own notification receipts"
on public.elearning_notification_reads for insert to authenticated
with check (user_id = (select auth.uid()));

grant select on table public.elearning_notifications to authenticated;
grant select, insert on table public.elearning_notification_reads to authenticated;
grant select, insert, update, delete on table public.elearning_notifications to service_role;
grant select, insert, update, delete on table public.elearning_notification_reads to service_role;

-- Profiles are written only through authenticated server actions with an allow-list.
-- Removing the direct UPDATE grant prevents clients from changing role/status fields.
revoke update on table public.elearning_profiles from authenticated;
