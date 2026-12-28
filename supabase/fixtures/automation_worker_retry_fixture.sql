-- Synthetic failing-rule fixture for the disposable worker retry integration.
-- Run only after the happy-path worker integration has completed.
-- Uses a separate workspace so its single event is isolated from prior fixtures.

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values (
  '76000000-0000-4000-8000-000000000001',
  'authenticated',
  'authenticated',
  'automation-retry-ci@example.invalid',
  '',
  now(),
  '{}'::jsonb,
  '{}'::jsonb,
  now(),
  now()
);

insert into public.workspaces (id, name, owner_id)
values (
  '75000000-0000-4000-8000-000000000001',
  'Disposable automation retry CI workspace',
  '76000000-0000-4000-8000-000000000001'
);

insert into public.workspace_members (workspace_id, user_id, role)
values (
  '75000000-0000-4000-8000-000000000001',
  '76000000-0000-4000-8000-000000000001',
  'owner'
);

insert into public.automation_rules (
  workspace_id, id, name, trigger_type, conditions, actions, created_by
) values (
  '75000000-0000-4000-8000-000000000001',
  '77000000-0000-4000-8000-000000000001',
  'HTTP worker controlled failure test',
  'task.status_changed',
  '{"new_status":"blocked"}'::jsonb,
  '[{"type":"unsupported_ci_action","title":"[CI] Must not execute"}]'::jsonb,
  '76000000-0000-4000-8000-000000000001'
);

insert into public.tasks (
  workspace_id, id, title, status, priority, owner, due_date
) values (
  '75000000-0000-4000-8000-000000000001',
  'automation-retry-source',
  '[CI] Retry source task',
  'todo',
  'medium',
  'CI fixture',
  current_date + 1
);

update public.tasks
set status = 'blocked'
where workspace_id = '75000000-0000-4000-8000-000000000001'
  and id = 'automation-retry-source';
