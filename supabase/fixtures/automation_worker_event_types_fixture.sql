-- Synthetic event-type fixtures for disposable exception/account worker integration.
-- Run only in the local Supabase CI stack.

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values (
  '78000000-0000-4000-8000-000000000001',
  'authenticated',
  'authenticated',
  'automation-event-types-ci@example.invalid',
  '',
  now(),
  '{}'::jsonb,
  '{}'::jsonb,
  now(),
  now()
);

insert into public.workspaces (id, name, owner_id)
values (
  '79000000-0000-4000-8000-000000000001',
  'Disposable automation event types CI workspace',
  '78000000-0000-4000-8000-000000000001'
);

insert into public.workspace_members (workspace_id, user_id, role)
values (
  '79000000-0000-4000-8000-000000000001',
  '78000000-0000-4000-8000-000000000001',
  'owner'
);

insert into public.accounts (workspace_id, id, name, health)
values (
  '79000000-0000-4000-8000-000000000001',
  'automation-event-account',
  'Automation event-type CI account',
  'healthy'
);

insert into public.automation_rules (
  workspace_id, id, name, trigger_type, conditions, actions, created_by
) values
(
  '79000000-0000-4000-8000-000000000001',
  '7a000000-0000-4000-8000-000000000001',
  'Exception-created worker integration',
  'exception.created',
  '{"severity":"high"}'::jsonb,
  '[{"type":"create_task","title":"[CI] Exception-created follow-up"}]'::jsonb,
  '78000000-0000-4000-8000-000000000001'
),
(
  '79000000-0000-4000-8000-000000000001',
  '7a000000-0000-4000-8000-000000000002',
  'Exception-status worker integration',
  'exception.status_changed',
  '{"new_status":"investigating"}'::jsonb,
  '[{"type":"create_task","title":"[CI] Exception-status follow-up"}]'::jsonb,
  '78000000-0000-4000-8000-000000000001'
),
(
  '79000000-0000-4000-8000-000000000001',
  '7a000000-0000-4000-8000-000000000003',
  'Account-health worker integration',
  'account.health_changed',
  '{"new_health":"critical"}'::jsonb,
  '[{"type":"create_exception","title":"[CI] Account health exception"}]'::jsonb,
  '78000000-0000-4000-8000-000000000001'
);

insert into public.operational_exceptions (
  workspace_id, id, title, severity, status, owner
) values (
  '79000000-0000-4000-8000-000000000001',
  'automation-event-source',
  '[CI] Source exception',
  'high',
  'open',
  'CI fixture'
);

update public.operational_exceptions
set status = 'investigating'
where workspace_id = '79000000-0000-4000-8000-000000000001'
  and id = 'automation-event-source';

update public.accounts
set health = 'critical'
where workspace_id = '79000000-0000-4000-8000-000000000001'
  and id = 'automation-event-account';
