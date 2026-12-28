-- Unified append-only operational activity for tasks, exceptions, and accounts.
-- Additive migration; validate in disposable Supabase before any hosted rollout.

create table if not exists public.operational_activity (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  entity_type text not null check (entity_type in ('task', 'exception', 'account')),
  entity_id text not null,
  entity_name text not null,
  action text not null check (action in ('created', 'updated', 'deleted')),
  actor_id uuid references auth.users(id) on delete set null,
  changed_fields jsonb not null default '{}'::jsonb
    check (jsonb_typeof(changed_fields) = 'object'),
  created_at timestamptz not null default now(),
  primary key (workspace_id, id)
);

create index if not exists operational_activity_workspace_created_idx
  on public.operational_activity (workspace_id, created_at desc);

alter table public.operational_activity enable row level security;

drop policy if exists "Members can read operational activity" on public.operational_activity;
create policy "Members can read operational activity" on public.operational_activity
for select to authenticated
using (public.is_workspace_member(workspace_id));

revoke all on public.operational_activity from public, anon, authenticated;
grant select on public.operational_activity to authenticated;

create or replace function public.capture_operational_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  before_row jsonb;
  after_row jsonb;
  changed jsonb := '{}'::jsonb;
  field_name text;
  entity_key text;
  entity_label text;
  workspace_key uuid;
  operation text := lower(tg_op);
  actor uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    after_row := to_jsonb(new);
    workspace_key := (after_row ->> 'workspace_id')::uuid;
    entity_key := after_row ->> 'id';
    entity_label := coalesce(after_row ->> tg_argv[0], entity_key);
    foreach field_name in array string_to_array(tg_argv[1], ',') loop
      if after_row ? field_name then
        changed := changed || jsonb_build_object(field_name, jsonb_build_object('new', after_row -> field_name));
      end if;
    end loop;
    operation := 'created';
  elsif tg_op = 'UPDATE' then
    before_row := to_jsonb(old);
    after_row := to_jsonb(new);
    workspace_key := (after_row ->> 'workspace_id')::uuid;
    entity_key := after_row ->> 'id';
    entity_label := coalesce(after_row ->> tg_argv[0], entity_key);
    foreach field_name in array string_to_array(tg_argv[1], ',') loop
      if before_row -> field_name is distinct from after_row -> field_name then
        changed := changed || jsonb_build_object(
          field_name,
          jsonb_build_object('old', before_row -> field_name, 'new', after_row -> field_name)
        );
      end if;
    end loop;
    if changed = '{}'::jsonb then
      return new;
    end if;
    operation := 'updated';
  else
    before_row := to_jsonb(old);
    workspace_key := (before_row ->> 'workspace_id')::uuid;
    entity_key := before_row ->> 'id';
    entity_label := coalesce(before_row ->> tg_argv[0], entity_key);
    foreach field_name in array string_to_array(tg_argv[1], ',') loop
      if before_row ? field_name then
        changed := changed || jsonb_build_object(field_name, before_row -> field_name);
      end if;
    end loop;
    operation := 'deleted';
  end if;

  insert into public.operational_activity (
    workspace_id, entity_type, entity_id, entity_name, action, actor_id, changed_fields
  ) values (
    workspace_key, tg_argv[2], entity_key, entity_label, operation, actor, changed
  );

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

revoke all on function public.capture_operational_activity() from public, anon, authenticated;

drop trigger if exists tasks_capture_operational_activity on public.tasks;
create trigger tasks_capture_operational_activity
after insert or update or delete on public.tasks
for each row execute function public.capture_operational_activity('title', 'title,status,priority,owner,due_date,account_id', 'task');

drop trigger if exists exceptions_capture_operational_activity on public.operational_exceptions;
create trigger exceptions_capture_operational_activity
after insert or update or delete on public.operational_exceptions
for each row execute function public.capture_operational_activity('title', 'title,status,severity,owner,due_date,account_id,resolution_note', 'exception');

drop trigger if exists accounts_capture_operational_activity on public.accounts;
create trigger accounts_capture_operational_activity
after insert or update or delete on public.accounts
for each row execute function public.capture_operational_activity('name', 'name,industry,owner,health', 'account');

comment on table public.operational_activity is
  'Append-only workspace timeline for task, exception, and account lifecycle changes.';
