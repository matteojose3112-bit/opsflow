-- Synthetic fixture for the disposable local Edge Function HTTP workflow.
-- Run only after `supabase start` and migrations have completed.
-- Fixed IDs are safe because every workflow run starts from a clean disposable database.

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values (
  '72000000-0000-4000-8000-000000000001',
  'authenticated',
  'authenticated',
  'automation-http-ci@example.invalid',
  '',
  now(),
  '{}'::jsonb,
  '{}'::jsonb,
  now(),
  now()
);

insert into public.workspaces (id, name, owner_id)
values (
  '73000000-0000-4000-8000-000000000001',
  'Disposable automation HTTP CI workspace',
  '72000000-0000-4000-8000-000000000001'
);

insert into public.workspace_members (workspace_id, user_id, role)
values (
  '73000000-0000-4000-8000-000000000001',
  '72000000-0000-4000-8000-000000000001',
  'owner'
);

insert into public.automation_rules (
  workspace_id, id, name, trigger_type, conditions, actions, created_by
) values (
  '73000000-0000-4000-8000-000000000001',
  '74000000-0000-4000-8000-000000000001',
  'HTTP worker integration test',
  'task.status_changed',
  '{"new_status":"blocked"}'::jsonb,
  '[{"type":"create_task","title":"[CI] Automation follow-up"}]'::jsonb,
  '72000000-0000-4000-8000-000000000001'
);

insert into public.tasks (
  workspace_id, id, title, status, priority, owner, due_date
) values (
  '73000000-0000-4000-8000-000000000001',
  'automation-http-ci-source',
  '[CI] Source task',
  'todo',
  'medium',
  'CI fixture',
  current_date + 1
);

-- The domain trigger creates the single pending event consumed by the worker.
update public.tasks
set status = 'blocked'
where workspace_id = '73000000-0000-4000-8000-000000000001'
  and id = 'automation-http-ci-source';
