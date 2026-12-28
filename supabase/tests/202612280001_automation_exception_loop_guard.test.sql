-- Run with: supabase test db
-- Internal create_exception actions must not recursively enqueue exception.created.
create extension if not exists pgtap with schema extensions;

begin;
select extensions.plan(1);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values (
  '82000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
  'automation-loop-owner@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()
) on conflict (id) do nothing;

insert into public.workspaces (id, name, owner_id)
values ('83000000-0000-4000-8000-000000000001', 'Automation loop test', '82000000-0000-4000-8000-000000000001');

insert into public.automation_rules (workspace_id, id, name, trigger_type, actions)
values (
  '83000000-0000-4000-8000-000000000001',
  '84000000-0000-4000-8000-000000000001',
  'Create exception without recursion',
  'task.status_changed',
  '[{"type":"create_exception","title":"[TEST] Generated exception"}]'::jsonb
);

insert into public.automation_events (
  workspace_id, id, event_type, entity_type, entity_id, payload, status, locked_at, lease_token
) values (
  '83000000-0000-4000-8000-000000000001',
  '85000000-0000-4000-8000-000000000001',
  'task.status_changed',
  'task',
  'synthetic-source-task',
  '{"previous_status":"todo","new_status":"blocked"}'::jsonb,
  'processing',
  now(),
  '86000000-0000-4000-8000-000000000001'
);

set local role service_role;
select public.execute_automation_action(
  '83000000-0000-4000-8000-000000000001',
  '85000000-0000-4000-8000-000000000001',
  '86000000-0000-4000-8000-000000000001',
  '84000000-0000-4000-8000-000000000001',
  0,
  '{"type":"create_exception","title":"[TEST] Generated exception"}'::jsonb
);
reset role;

select extensions.is(
  (select count(*)::integer from public.automation_events
   where workspace_id = '83000000-0000-4000-8000-000000000001'
     and event_type = 'exception.created'),
  0,
  'automation-created exceptions do not enqueue recursive exception.created events'
);

select * from extensions.finish();
rollback;
