-- Run with: supabase test db
-- Regression coverage for every supported domain-to-outbox trigger and private outbox access.
create extension if not exists pgtap with schema extensions;

begin;
select extensions.plan(8);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values (
  '87000000-0000-4000-8000-000000000001',
  'authenticated',
  'authenticated',
  'automation-events-owner@example.invalid',
  '',
  now(),
  '{}'::jsonb,
  '{}'::jsonb,
  now(),
  now()
) on conflict (id) do nothing;

insert into public.workspaces (id, name, owner_id)
values (
  '88000000-0000-4000-8000-000000000001',
  'Automation event capture test',
  '87000000-0000-4000-8000-000000000001'
);

insert into public.workspace_members (workspace_id, user_id, role)
values (
  '88000000-0000-4000-8000-000000000001',
  '87000000-0000-4000-8000-000000000001',
  'owner'
);

insert into public.accounts (workspace_id, id, name, health)
values (
  '88000000-0000-4000-8000-000000000001',
  'automation-event-account',
  'Automation event test account',
  'healthy'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '87000000-0000-4000-8000-000000000001', true);

insert into public.operational_exceptions (
  workspace_id, id, title, severity, status, owner
) values (
  '88000000-0000-4000-8000-000000000001',
  'automation-event-exception',
  'Synthetic event-capture exception',
  'high',
  'open',
  'CI fixture'
);

select extensions.throws_ok(
  $$select count(*) from public.automation_events
    where workspace_id = '88000000-0000-4000-8000-000000000001'$$,
  '42501',
  null,
  'authenticated users cannot read the private automation outbox'
);
reset role;

select extensions.is(
  (select count(*)::integer from public.automation_events
   where workspace_id = '88000000-0000-4000-8000-000000000001'
     and event_type = 'exception.created'
     and entity_id = 'automation-event-exception'),
  1,
  'creating an exception emits exactly one exception.created event'
);

select extensions.is(
  (select payload ->> 'severity' from public.automation_events
   where workspace_id = '88000000-0000-4000-8000-000000000001'
     and event_type = 'exception.created'
     and entity_id = 'automation-event-exception'),
  'high',
  'exception.created captures the new severity'
);

set local role authenticated;
update public.operational_exceptions
set status = 'investigating'
where workspace_id = '88000000-0000-4000-8000-000000000001'
  and id = 'automation-event-exception';
reset role;

select extensions.is(
  (select count(*)::integer from public.automation_events
   where workspace_id = '88000000-0000-4000-8000-000000000001'
     and event_type = 'exception.status_changed'
     and entity_id = 'automation-event-exception'),
  1,
  'changing exception status emits exactly one exception.status_changed event'
);

select extensions.is(
  (select payload ->> 'new_status' from public.automation_events
   where workspace_id = '88000000-0000-4000-8000-000000000001'
     and event_type = 'exception.status_changed'
     and entity_id = 'automation-event-exception'),
  'investigating',
  'exception.status_changed captures the new status'
);

set local role authenticated;
update public.accounts
set health = 'critical'
where workspace_id = '88000000-0000-4000-8000-000000000001'
  and id = 'automation-event-account';
reset role;

select extensions.is(
  (select count(*)::integer from public.automation_events
   where workspace_id = '88000000-0000-4000-8000-000000000001'
     and event_type = 'account.health_changed'
     and entity_id = 'automation-event-account'),
  1,
  'changing account health emits exactly one account.health_changed event'
);

select extensions.is(
  (select payload ->> 'new_health' from public.automation_events
   where workspace_id = '88000000-0000-4000-8000-000000000001'
     and event_type = 'account.health_changed'
     and entity_id = 'automation-event-account'),
  'critical',
  'account.health_changed captures the new health value'
);

-- An UPDATE OF health trigger must not emit an event when the value is unchanged.
set local role authenticated;
update public.accounts
set health = 'critical'
where workspace_id = '88000000-0000-4000-8000-000000000001'
  and id = 'automation-event-account';
reset role;

select extensions.is(
  (select count(*)::integer from public.automation_events
   where workspace_id = '88000000-0000-4000-8000-000000000001'
     and event_type = 'account.health_changed'
     and entity_id = 'automation-event-account'),
  1,
  'an unchanged account health value does not emit a duplicate event'
);

select * from extensions.finish();
rollback;
