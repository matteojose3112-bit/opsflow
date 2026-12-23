-- Run with: supabase test db
-- Automation schema, role boundaries, and transactional event capture.
create extension if not exists pgtap with schema extensions;

begin;
select extensions.plan(16);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('50000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'automation-owner@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('50000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'automation-admin@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('50000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'automation-member@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('50000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'automation-viewer@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now())
on conflict (id) do nothing;

insert into public.workspaces (id, name, owner_id)
values ('60000000-0000-4000-8000-000000000001', 'Automation workspace', '50000000-0000-4000-8000-000000000001');

insert into public.workspace_members (workspace_id, user_id, role)
values
  ('60000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', 'owner'),
  ('60000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000002', 'admin'),
  ('60000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000003', 'member'),
  ('60000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000004', 'viewer');

insert into public.tasks (workspace_id, id, title, status, priority, owner, due_date)
values ('60000000-0000-4000-8000-000000000001', 'automation-task', 'Automation test task', 'todo', 'medium', 'Member', current_date + 1);

insert into public.accounts (workspace_id, id, name, health)
values ('60000000-0000-4000-8000-000000000001', 'automation-account', 'Automation test account', 'healthy');

set local role authenticated;
select set_config('request.jwt.claim.sub', '50000000-0000-4000-8000-000000000001', true);
select extensions.lives_ok(
  $$insert into public.automation_rules (workspace_id, name, trigger_type, conditions, actions, created_by)
    values ('60000000-0000-4000-8000-000000000001', 'Escalate blocked work', 'task.status_changed',
      '{"new_status":"blocked"}'::jsonb, '[{"type":"create_task"}]'::jsonb, '50000000-0000-4000-8000-000000000001')$$$,
  'owner can create a workspace automation rule'
);
select extensions.is((select count(*)::integer from public.automation_rules), 1, 'owner can read automation rules');
select extensions.throws_ok(
  $$insert into public.automation_rules (workspace_id, name, trigger_type, actions)
    values ('60000000-0000-4000-8000-000000000001', 'Invalid trigger', 'task.created', '[{"type":"create_task"}]'::jsonb)$$$,
  '23514', null, 'unsupported trigger types are rejected'
);
select extensions.throws_ok(
  $$insert into public.automation_rules (workspace_id, name, trigger_type, actions)
    values ('60000000-0000-4000-8000-000000000001', 'No actions', 'task.status_changed', '[]'::jsonb)$$$,
  '23514', null, 'rules require at least one action'
);

select set_config('request.jwt.claim.sub', '50000000-0000-4000-8000-000000000003', true);
select extensions.is((select count(*)::integer from public.automation_rules), 1, 'members can read workspace automation rules');
select extensions.throws_ok(
  $$insert into public.automation_rules (workspace_id, name, trigger_type, actions)
    values ('60000000-0000-4000-8000-000000000001', 'Member rule', 'task.status_changed', '[{"type":"create_task"}]'::jsonb)$$$,
  '42501', null, 'members cannot create automation rules'
);
select extensions.lives_ok(
  $$update public.automation_rules set enabled = false where name = 'Escalate blocked work'$$,
  'member update is safely filtered by row-level security'
);
select extensions.is(
  (select enabled from public.automation_rules where name = 'Escalate blocked work'),
  true, 'members cannot change automation rules'
);
select extensions.throws_ok(
  $$select count(*) from public.automation_events$$$,
  '42501', null, 'members cannot read the private event outbox'
);
select extensions.throws_ok(
  $$insert into public.automation_runs (workspace_id, status)
    values ('60000000-0000-4000-8000-000000000001', 'queued')$$$,
  '42501', null, 'members cannot create execution records'
);

select extensions.lives_ok(
  $$$update public.tasks set status = 'blocked'
    where workspace_id = '60000000-0000-4000-8000-000000000001' and id = 'automation-task'$$$,
  'task status updates remain available to workspace editors'
);
reset role;
select extensions.is(
  (select count(*)::integer from public.automation_events where event_type = 'task.status_changed' and entity_id = 'automation-task'),
  1, 'task status changes enqueue one transactional event'
);
select extensions.is(
  (select payload ->> 'new_status' from public.automation_events where event_type = 'task.status_changed' and entity_id = 'automation-task'),
  'blocked', 'task event records the new status'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '50000000-0000-4000-8000-000000000004', true);
select extensions.throws_ok(
  $$insert into public.automation_rules (workspace_id, name, trigger_type, actions)
    values ('60000000-0000-4000-8000-000000000001', 'Viewer rule', 'task.status_changed', '[{"type":"create_task"}]'::jsonb)$$$,
  '42501', null, 'viewers cannot create automation rules'
);
select extensions.lives_ok(
  $$update public.accounts set health = 'critical'
    where workspace_id = '60000000-0000-4000-8000-000000000001' and id = 'automation-account'$$,
  'viewer account update is safely filtered by row-level security'
);
reset role;
select extensions.is(
  (select health from public.accounts where workspace_id = '60000000-0000-4000-8000-000000000001' and id = 'automation-account'),
  'healthy', 'viewers cannot change account health'
);

select * from extensions.finish();
rollback;
