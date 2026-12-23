-- Reliable server-side automation processing.
-- This migration is additive and must be applied separately to hosted Supabase.

alter table public.automation_runs
  add column if not exists idempotency_key text;

update public.automation_runs
set idempotency_key = id::text
where idempotency_key is null;

alter table public.automation_runs
  alter column idempotency_key set not null;

create unique index if not exists automation_runs_workspace_idempotency_uidx
  on public.automation_runs (workspace_id, idempotency_key);

create table if not exists public.automation_action_receipts (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  idempotency_key text not null,
  event_id uuid not null,
  rule_id uuid not null,
  action_index integer not null check (action_index between 0 and 9),
  action_type text not null check (action_type in ('create_task', 'create_exception')),
  result jsonb not null default '{}'::jsonb check (jsonb_typeof(result) = 'object'),
  created_at timestamptz not null default now(),
  primary key (workspace_id, idempotency_key),
  foreign key (workspace_id, event_id)
    references public.automation_events (workspace_id, id) on delete cascade,
  foreign key (workspace_id, rule_id)
    references public.automation_rules (workspace_id, id) on delete cascade
);

alter table public.automation_action_receipts enable row level security;
revoke all on public.automation_action_receipts from public, anon, authenticated;
grant all on public.automation_action_receipts to service_role;

-- Claim pending events in one transaction. SKIP LOCKED permits multiple workers
-- without double-claiming; stale leases become eligible after a worker crash.
create or replace function public.claim_automation_events(
  p_batch_size integer default 10,
  p_lease_seconds integer default 120,
  p_max_attempts integer default 5
)
returns setof public.automation_events
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.automation_events
  set status = 'failed',
      locked_at = null,
      last_error = coalesce(last_error, 'Worker lease expired after maximum attempts.')
  where status = 'processing'
    and locked_at < now() - make_interval(secs => greatest(30, least(p_lease_seconds, 3600)))
    and attempt_count >= greatest(1, least(p_max_attempts, 10));

  return query
  with candidates as (
    select e.workspace_id, e.id
    from public.automation_events e
    where (
      (e.status in ('pending', 'failed') and e.available_at <= now()
        and e.attempt_count < greatest(1, least(p_max_attempts, 10)))
      or
      (e.status = 'processing'
        and e.locked_at < now() - make_interval(secs => greatest(30, least(p_lease_seconds, 3600)))
        and e.attempt_count < greatest(1, least(p_max_attempts, 10)))
    )
    order by e.available_at, e.created_at
    for update skip locked
    limit greatest(1, least(p_batch_size, 25))
  )
  update public.automation_events e
  set status = 'processing',
      attempt_count = e.attempt_count + 1,
      locked_at = now(),
      last_error = null
  from candidates c
  where e.workspace_id = c.workspace_id and e.id = c.id
  returning e.*;
end;
$$;

create or replace function public.complete_automation_event(
  p_workspace_id uuid,
  p_event_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed integer;
begin
  update public.automation_events
  set status = 'processed',
      processed_at = now(),
      locked_at = null,
      last_error = null
  where workspace_id = p_workspace_id and id = p_event_id and status = 'processing';
  get diagnostics changed = row_count;
  return changed = 1;
end;
$$;

create or replace function public.fail_automation_event(
  p_workspace_id uuid,
  p_event_id uuid,
  p_error text,
  p_retry_seconds integer default 60,
  p_max_attempts integer default 5
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_status text;
begin
  update public.automation_events
  set status = case
        when attempt_count >= greatest(1, least(p_max_attempts, 10)) then 'failed'
        else 'pending'
      end,
      available_at = now() + make_interval(secs => greatest(5, least(p_retry_seconds, 3600))),
      locked_at = null,
      last_error = left(coalesce(p_error, 'Automation worker failed.'), 1000)
  where workspace_id = p_workspace_id and id = p_event_id and status = 'processing'
  returning status into new_status;
  return new_status;
end;
$$;

-- Each action receipt and its domain insert commit atomically. A retry returns
-- the stored result instead of creating a duplicate task/exception.
create or replace function public.execute_automation_action(
  p_workspace_id uuid,
  p_event_id uuid,
  p_rule_id uuid,
  p_action_index integer,
  p_action jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  event_row public.automation_events%rowtype;
  rule_row public.automation_rules%rowtype;
  action_key text;
  receipt_result jsonb;
  action_type text;
  action_id text;
  action_title text;
  action_description text;
  action_owner text;
  action_status text;
  action_priority text;
  action_severity text;
  action_due_date date;
  action_task_id text;
begin
  if p_action_index < 0 or p_action_index > 9
     or jsonb_typeof(p_action) <> 'object'
     or not (p_action ? 'type')
     or jsonb_typeof(p_action->'type') <> 'string' then
    raise exception 'Invalid automation action.' using errcode = '22023';
  end if;

  select * into event_row
  from public.automation_events
  where workspace_id = p_workspace_id and id = p_event_id;
  if not found then
    raise exception 'Automation event not found.' using errcode = '22023';
  end if;

  select * into rule_row
  from public.automation_rules
  where workspace_id = p_workspace_id and id = p_rule_id
    and enabled = true and trigger_type = event_row.event_type;
  if not found then
    raise exception 'Enabled automation rule not found for event.' using errcode = '22023';
  end if;

  action_type := p_action->>'type';
  action_key := p_event_id::text || ':' || p_rule_id::text || ':' || p_action_index::text;

  if action_type = 'create_task' then
    if p_action - array['type','title','description','status','priority','owner','due_date']::text[] <> '{}'::jsonb then
      raise exception 'Unsupported create_task field.' using errcode = '22023';
    end if;
  elsif action_type = 'create_exception' then
    if p_action - array['type','title','description','severity','status','owner','due_date','task_id']::text[] <> '{}'::jsonb then
      raise exception 'Unsupported create_exception field.' using errcode = '22023';
    end if;
  else
    raise exception 'Unsupported automation action.' using errcode = '22023';
  end if;

  if jsonb_typeof(p_action->'title') <> 'string'
     or length(trim(p_action->>'title')) < 1
     or length(p_action->>'title') > 240 then
    raise exception 'Action title must contain 1 to 240 characters.' using errcode = '22023';
  end if;

  action_title := trim(p_action->>'title');
  action_description := coalesce(p_action->>'description', '');
  action_owner := coalesce(p_action->>'owner', 'Automation');
  if length(action_description) > 2000 or length(action_owner) not between 1 and 120 then
    raise exception 'Invalid action description or owner.' using errcode = '22023';
  end if;

  if p_action ? 'due_date' then
    if jsonb_typeof(p_action->'due_date') <> 'string'
       or (p_action->>'due_date') !~ '^\d{4}-\d{2}-\d{2}$' then
      raise exception 'Action due_date must use YYYY-MM-DD.' using errcode = '22023';
    end if;
    action_due_date := (p_action->>'due_date')::date;
  end if;

  insert into public.automation_action_receipts (
    workspace_id, idempotency_key, event_id, rule_id, action_index, action_type
  ) values (
    p_workspace_id, action_key, p_event_id, p_rule_id, p_action_index, action_type
  ) on conflict (workspace_id, idempotency_key) do nothing;

  if not found then
    select result into receipt_result
    from public.automation_action_receipts
    where workspace_id = p_workspace_id and idempotency_key = action_key;
    return jsonb_build_object('duplicate', true, 'result', coalesce(receipt_result, '{}'::jsonb));
  end if;

  action_id := gen_random_uuid()::text;

  if action_type = 'create_task' then
    action_status := coalesce(p_action->>'status', 'todo');
    action_priority := coalesce(p_action->>'priority', 'medium');
    if action_status not in ('todo','in_progress','blocked','done')
       or action_priority not in ('low','medium','high','urgent') then
      raise exception 'Invalid task status or priority.' using errcode = '22023';
    end if;
    insert into public.tasks (
      workspace_id, id, title, description, status, priority, owner, due_date
    ) values (
      p_workspace_id, action_id, action_title, action_description,
      action_status, action_priority, action_owner,
      coalesce(action_due_date, current_date + 7)
    );
  else
    action_severity := coalesce(p_action->>'severity', 'medium');
    action_status := coalesce(p_action->>'status', 'open');
    action_task_id := p_action->>'task_id';
    if action_severity not in ('low','medium','high','critical')
       or action_status not in ('open','investigating','resolved') then
      raise exception 'Invalid exception severity or status.' using errcode = '22023';
    end if;
    insert into public.operational_exceptions (
      workspace_id, id, title, description, severity, status, owner, due_date, task_id
    ) values (
      p_workspace_id, action_id, action_title, action_description,
      action_severity, action_status, action_owner, action_due_date, action_task_id
    );
  end if;

  receipt_result := jsonb_build_object('id', action_id, 'type', action_type, 'title', action_title);
  update public.automation_action_receipts
  set result = receipt_result
  where workspace_id = p_workspace_id and idempotency_key = action_key;

  return jsonb_build_object('duplicate', false, 'result', receipt_result);
end;
$$;

-- Avoid automation loops: an exception created by an automation action must
-- not emit another exception.created event.
create or replace function public.capture_exception_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_setting('opsflow.automation_action', true) = 'true' then
    return new;
  end if;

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

-- The flag is transaction-local and only set inside this trusted function.
-- The SECURITY DEFINER function runs as the migration owner.
create or replace function public.execute_automation_action(
  p_workspace_id uuid,
  p_event_id uuid,
  p_rule_id uuid,
  p_action_index integer,
  p_action jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  event_row public.automation_events%rowtype;
  rule_row public.automation_rules%rowtype;
  action_key text;
  receipt_result jsonb;
  action_type text;
  action_id text;
  action_title text;
  action_description text;
  action_owner text;
  action_status text;
  action_priority text;
  action_severity text;
  action_due_date date;
  action_task_id text;
begin
  if p_action_index < 0 or p_action_index > 9
     or jsonb_typeof(p_action) <> 'object'
     or not (p_action ? 'type')
     or jsonb_typeof(p_action->'type') <> 'string' then
    raise exception 'Invalid automation action.' using errcode = '22023';
  end if;

  select * into event_row from public.automation_events
  where workspace_id = p_workspace_id and id = p_event_id;
  if not found then raise exception 'Automation event not found.' using errcode = '22023'; end if;

  select * into rule_row from public.automation_rules
  where workspace_id = p_workspace_id and id = p_rule_id
    and enabled = true and trigger_type = event_row.event_type;
  if not found then raise exception 'Enabled automation rule not found for event.' using errcode = '22023'; end if;

  action_type := p_action->>'type';
  action_key := p_event_id::text || ':' || p_rule_id::text || ':' || p_action_index::text;

  if action_type = 'create_task' then
    if p_action - array['type','title','description','status','priority','owner','due_date']::text[] <> '{}'::jsonb then
      raise exception 'Unsupported create_task field.' using errcode = '22023';
    end if;
  elsif action_type = 'create_exception' then
    if p_action - array['type','title','description','severity','status','owner','due_date','task_id']::text[] <> '{}'::jsonb then
      raise exception 'Unsupported create_exception field.' using errcode = '22023';
    end if;
  else
    raise exception 'Unsupported automation action.' using errcode = '22023';
  end if;

  if jsonb_typeof(p_action->'title') <> 'string'
     or length(trim(p_action->>'title')) < 1 or length(p_action->>'title') > 240 then
    raise exception 'Invalid action title.' using errcode = '22023';
  end if;
  action_title := trim(p_action->>'title');
  action_description := coalesce(p_action->>'description', '');
  action_owner := coalesce(p_action->>'owner', 'Automation');
  if length(action_description) > 2000 or length(action_owner) not between 1 and 120 then
    raise exception 'Invalid action description or owner.' using errcode = '22023';
  end if;
  if p_action ? 'due_date' then
    if jsonb_typeof(p_action->'due_date') <> 'string'
       or (p_action->>'due_date') !~ '^\d{4}-\d{2}-\d{2}$' then
      raise exception 'Invalid action due_date.' using errcode = '22023';
    end if;
    action_due_date := (p_action->>'due_date')::date;
  end if;

  insert into public.automation_action_receipts (
    workspace_id, idempotency_key, event_id, rule_id, action_index, action_type
  ) values (p_workspace_id, action_key, p_event_id, p_rule_id, p_action_index, action_type)
  on conflict (workspace_id, idempotency_key) do nothing;

  if not found then
    select result into receipt_result from public.automation_action_receipts
    where workspace_id = p_workspace_id and idempotency_key = action_key;
    return jsonb_build_object('duplicate', true, 'result', coalesce(receipt_result, '{}'::jsonb));
  end if;

  action_id := gen_random_uuid()::text;
  perform set_config('opsflow.automation_action', 'true', true);

  if action_type = 'create_task' then
    action_status := coalesce(p_action->>'status', 'todo');
    action_priority := coalesce(p_action->>'priority', 'medium');
    if action_status not in ('todo','in_progress','blocked','done')
       or action_priority not in ('low','medium','high','urgent') then
      raise exception 'Invalid task status or priority.' using errcode = '22023';
    end if;
    insert into public.tasks (workspace_id,id,title,description,status,priority,owner,due_date)
    values (p_workspace_id,action_id,action_title,action_description,action_status,action_priority,action_owner,coalesce(action_due_date,current_date+7));
  else
    action_severity := coalesce(p_action->>'severity', 'medium');
    action_status := coalesce(p_action->>'status', 'open');
    action_task_id := p_action->>'task_id';
    if action_severity not in ('low','medium','high','critical')
       or action_status not in ('open','investigating','resolved') then
      raise exception 'Invalid exception severity or status.' using errcode = '22023';
    end if;
    insert into public.operational_exceptions (workspace_id,id,title,description,severity,status,owner,due_date,task_id)
    values (p_workspace_id,action_id,action_title,action_description,action_severity,action_status,action_owner,action_due_date,action_task_id);
  end if;

  receipt_result := jsonb_build_object('id',action_id,'type',action_type,'title',action_title);
  update public.automation_action_receipts set result = receipt_result
  where workspace_id = p_workspace_id and idempotency_key = action_key;
  return jsonb_build_object('duplicate',false,'result',receipt_result);
end;
$$;

revoke all on function public.claim_automation_events(integer,integer,integer) from public, anon, authenticated;
revoke all on function public.complete_automation_event(uuid,uuid) from public, anon, authenticated;
revoke all on function public.fail_automation_event(uuid,uuid,text,integer,integer) from public, anon, authenticated;
revoke all on function public.execute_automation_action(uuid,uuid,uuid,integer,jsonb) from public, anon, authenticated;
grant execute on function public.claim_automation_events(integer,integer,integer) to service_role;
grant execute on function public.complete_automation_event(uuid,uuid) to service_role;
grant execute on function public.fail_automation_event(uuid,uuid,text,integer,integer) to service_role;
grant execute on function public.execute_automation_action(uuid,uuid,uuid,integer,jsonb) to service_role;

comment on table public.automation_action_receipts is
  'Private idempotency receipts for transactional automation actions; service-role worker only.';
