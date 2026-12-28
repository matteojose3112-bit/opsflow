-- Persistent exception ownership labels and resolution context.
-- Repository migration only; apply to a confirmed staging environment separately.

alter table public.operational_exceptions
  add column if not exists resolution_note text,
  add column if not exists resolved_at timestamptz,
  add column if not exists resolved_by uuid references auth.users(id) on delete set null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'operational_exceptions_resolution_note_length'
      and conrelid = 'public.operational_exceptions'::regclass
  ) then
    alter table public.operational_exceptions
      add constraint operational_exceptions_resolution_note_length
      check (
        resolution_note is null
        or (length(trim(resolution_note)) between 1 and 2000)
      );
  end if;
end;
$$;

-- Preserve a best-effort timestamp for exceptions that were already resolved
-- before this migration; their historical actor/note is intentionally unknown.
update public.operational_exceptions
   set resolved_at = coalesce(resolved_at, updated_at)
 where status = 'resolved';

create or replace function public.track_exception_resolution()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'resolved'
     and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    if new.resolution_note is null or length(trim(new.resolution_note)) = 0 then
      raise exception 'A resolution note is required when resolving an exception'
        using errcode = '22023';
    end if;
    new.resolution_note := trim(new.resolution_note);
    new.resolved_at := clock_timestamp();
    new.resolved_by := (select auth.uid());
  elsif tg_op = 'UPDATE'
        and old.status = 'resolved'
        and new.status is distinct from old.status then
    -- A reopened exception no longer has an active resolution.
    new.resolution_note := null;
    new.resolved_at := null;
    new.resolved_by := null;
  end if;
  return new;
end;
$$;

revoke all on function public.track_exception_resolution() from public, anon, authenticated;

drop trigger if exists operational_exceptions_track_resolution on public.operational_exceptions;
create trigger operational_exceptions_track_resolution
before insert or update of status on public.operational_exceptions
for each row execute function public.track_exception_resolution();

comment on column public.operational_exceptions.owner is
  'Workspace-visible exception owner/assignee label; editable by workspace editors.';
comment on column public.operational_exceptions.resolution_note is
  'Current resolution summary; required on resolution and cleared when the exception is reopened.';
