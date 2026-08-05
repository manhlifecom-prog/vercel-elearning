-- Keep dashboard lesson totals ready so login does not recount thousands of rows.

alter table public.elearning_courses
  add column if not exists lesson_count integer not null default 0,
  add column if not exists active_lesson_count integer not null default 0;

update public.elearning_courses c
set
  lesson_count = (
    select count(*)::integer
    from public.elearning_lessons l
    where l.course_id = c.id
  ),
  active_lesson_count = (
    select count(*)::integer
    from public.elearning_lessons l
    where l.course_id = c.id and l.status = 'active'
  );

create or replace function public.sync_elearning_course_lesson_counts()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_course_id text;
begin
  target_course_id := case when tg_op = 'DELETE' then old.course_id else new.course_id end;

  update public.elearning_courses c
  set
    lesson_count = (
      select count(*)::integer
      from public.elearning_lessons l
      where l.course_id = target_course_id
    ),
    active_lesson_count = (
      select count(*)::integer
      from public.elearning_lessons l
      where l.course_id = target_course_id and l.status = 'active'
    )
  where c.id = target_course_id;

  if tg_op = 'UPDATE' and old.course_id is distinct from new.course_id then
    update public.elearning_courses c
    set
      lesson_count = (
        select count(*)::integer
        from public.elearning_lessons l
        where l.course_id = old.course_id
      ),
      active_lesson_count = (
        select count(*)::integer
        from public.elearning_lessons l
        where l.course_id = old.course_id and l.status = 'active'
      )
    where c.id = old.course_id;
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists elearning_lessons_sync_course_counts on public.elearning_lessons;
create trigger elearning_lessons_sync_course_counts
after insert or delete or update of course_id, status
on public.elearning_lessons
for each row execute function public.sync_elearning_course_lesson_counts();

revoke all on function public.sync_elearning_course_lesson_counts() from public, anon, authenticated;
