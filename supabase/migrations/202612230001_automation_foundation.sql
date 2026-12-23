-- OpsFlow deterministic automation foundation.
-- Creates a workspace-scoped rule catalog and a transactional event outbox.
-- This migration is additive; it does not alter or apply anything to hosted Supabase.

create table if not exists public.automation_rules (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  description text not null default '',
  trigger_type text not null check (trigger_type in (
    'task.status_changed',
    'exception.created',
    'exception.status_changed',
    'account.health_changed'
  )),
  conditions jsonb not null default '{}'::jsonb
    check (jsonb_typeof(conditions) = 'object'),
  actions jsonb not null
    check (jsonb_typeof(actions) = 'array' and jsonb_array_length(actions) between 1 and 10),
  enabled boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (workspace_id, id)
);

create index if not exists automation_rules_workspace_enabled_idx
  on public.automation_rules (workspace_id, enabled, trigger_type);

drop trigger if exists automation_rules_set_updated_at on public.automation_rules;
create trigger automation_rules_set_updated_at before update on public.automation_rules
for each row execute function public.set_updated_at();

-- Transactional outbox: domain changes and their event records commit together.
-- The browser roles cannot read or modify this queue; a trusted server-side worker
-- will process it in a later milestone.
create table if not exists public.automation_events (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  event_type text not null check (event_type in (
    'task.status_changed',
    'exception.created',
    'exception.status_changed',
    'account.health_changed'
  )),
  entity_type text not null check (entity_type in ('task', 'exception', 'account')),
  entity_id text not null,
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  status text not null default 'pending' check (status in ('pending', 'processing', 'processed', 'failed')),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  available_at timestamptz not null default now(),
  locked_at timestamptz,
  processed_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  primary key (workspace_id, id),
  check ((status = 'processed') = (processed_at is not null))
);

create index if not exists automation_events_pending_idx
  on public.automation_events (status, available_at, created_at)
  where status in ('pending', 'failed');

create table if not exists public.automation_runs (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  rule_id uuid,
  event_id uuid,
  status text not null check (status in ('queued', 'running', 'succeeded', 'failed', 'skipped')),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  started_at timestamptz,
  finished_at timestamptz,
  error_message text,
  result jsonb not null default '{}'::jsonb check (jsonb_typeof(result) = 'object'),
  created_at timestamptz not null default now(),
  primary key (workspace_id, id),
  foreign key (workspace_id, rule_id)
    references public.automation_rules (workspace_id, id) on delete set null (rule_id),
  foreign key (workspace_id, event_id)
    references public.automation_events (workspace_id, id) on delete set null (event_id)
);

create index if not exists automation_runs_workspace_created_idx
  on public.automation_runs (workspace_id, created_at desc);
create index if not exists automation_runs_workspace_status_idx
  on public.automation_runs (workspace_id, status, created_at desc);

alter table public.automation_rules enable row level security;
alter table public.automation_events enable row level security;
alter table public.automation_runs enable row level security;

drop policy if exists "Members can read automation rules" on public.automation_rules;
create policy "Members can read automation rules" on public.automation_rules
for select to authenticated using (public.is_workspace_member(workspace_id));

drop policy if exists "Admins can create automation rules" on public.automation_rules;
create policy "Admins can create automation rules" on public.automation_rules
for insert to authenticated with check (public.is_workspace_admin(workspace_id));

drop policy if exists "Admins can update automation rules" on public.automation_rules;
create policy "Admins can update automation rules" on public.automation_rules
for update to authenticated using (public.is_workspace_admin(workspace_id))
with check (public.is_workspace_admin(workspace_id));

drop policy if exists "Admins can delete automation rules" on public.automation_rules;
create policy "Admins can delete automation rules" on public.automation_rules
for delete to authenticated using (public.is_workspace_admin(workspace_id));

drop policy if exists "Members can read automation runs" on public.automation_runs;
create policy "Members can read automation runs" on public.automation_runs
for select to authenticated using (public.is_workspace_member(workspace_id));

-- Event records and run mutations are server-owned. No authenticated policy is
-- defined for automation_events, and authenticated users receive read-only
-- access to automation_runs.
revoke all on public.automation_events from public, anon, authenticated;
revoke insert, update, delete on public.automation_runs from public, anon, authenticated;
grant select on public.automation_rules, public.automation_runs to authenticated;
grant insert, update, delete on public.automation_rules to authenticated;
grant all on public.automation_rules, public.automation_events, public.automation_runs to service_role;

-- Emit compact domain events. Do not copy complete business records into the queue.
create or replace function public.capture_task_status_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status is distinct from new.status then
    insert into public.automation_events (workspace_id, event_type, entity_type, entity_id, payload)
    values (new.workspace_id, 'task.status_changed', 'task', new.id,
      jsonb_build_object('previous_status', old.status, 'new_status', new.status, 'title', new.title));
  end if;
  return new;
end;
$$;

create or replace function public.capture_exception_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.automation_events (workspace_id, event_type, entity_type, entity_id, payload)
    values (new.workspace_id, 'exception.created', 'exception', new.id,
      jsonb_build_object('severity', new.severity, 'status', new.status, 'title', new.title));
  elsif old.status is distinct from new.status then
    insert into public.automation_events (workspace_id, event_type, entity_type, entity_id, payload)
    values (new.workspace_id, 'exception.status_changed', 'exception', new.id,
      jsonb_build_object('previous_status', old.status, 'new_status', new.status, 'severity', new.severity, 'title', new.title));
  end if;
  return new;
end;
$$;

create or replace function public.capture_account_health_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.health is distinct from new.health then
    insert into public.automation_events (workspace_id, event_type, entity_type, entity_id, payload)
    values (new.workspace_id, 'account.health_changed', 'account', new.id,
      jsonb_build_object('previous_health', old.health, 'new_health', new.health, 'name', new.name));
  end if;
  return new;
end;
$$;

revoke all on function public.capture_task_status_event() from public, anon, authenticated;
revoke all on function public.capture_exception_event() from public, anon, authenticated;
revoke all on function public.capture_account_health_event() from public, anon, authenticated;

drop trigger if exists tasks_capture_automation_event on public.tasks;
create trigger tasks_capture_automation_event after update of status on public.tasks
for each row execute function public.capture_task_status_event();

drop trigger if exists exceptions_capture_automation_event on public.operational_exceptions;
create trigger exceptions_capture_automation_event after insert or update of status on public.operational_exceptions
for each row execute function public.capture_exception_event();

drop trigger if exists accounts_capture_automation_event on public.accounts;
create trigger accounts_capture_automation_event after update of health on public.accounts
for each row execute function public.capture_account_health_event();

comment on table public.automation_rules is
  'Workspace-scoped deterministic automation definitions. Execution is handled by a trusted worker.';
comment on table public.automation_events is
  'Private transactional outbox populated by domain triggers and consumed by a trusted worker.';
comment on table public.automation_runs is
  'Workspace-visible execution history; writes are restricted to the trusted worker.';
