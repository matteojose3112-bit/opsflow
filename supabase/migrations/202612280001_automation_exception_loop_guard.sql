-- Prevent internal automation actions from recursively generating exception events.
-- The flag is transaction-local and is set only inside the trusted action RPC.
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

revoke all on function public.capture_exception_event() from public, anon, authenticated;
