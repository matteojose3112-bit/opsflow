-- Run with: supabase test db
-- Unified operational activity: event capture, no-op suppression, workspace isolation, immutability.
create extension if not exists pgtap with schema extensions;

begin;
select extensions.plan(9);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('9c000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'ops-activity-owner@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('9c000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'ops-activity-viewer@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('9c000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'ops-activity-outsider@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now())
on conflict (id) do nothing;

insert into public.workspaces (id, name, owner_id)
values ('9d000000-0000-4000-8000-000000000001', 'Operational activity test', '9c000000-0000-4000-8000-000000000001');

insert into public.workspace_members (workspace_id, user_id, role)
values
  ('9d000000-0000-4000-8000-000000000001', '9c000000-0000-4000-8000-000000000001', 'owner'),
  ('9d000000-0000-4000-8000-000000000001', '9c000000-0000-4000-8000-000000000002', 'viewer');

set local role authenticated;
select set_config('request.jwt.claim.sub', '9c000000-0000-4000-8000-000000000001', true);

insert into public.tasks (workspace_id, id, title, description, status, priority, owner, due_date)
values ('9d000000-0000-4000-8000-000000000001', 'activity-task', 'Prepare launch', '', 'todo', 'high', 'Ops', current_date);

update public.tasks set status = 'in_progress'
where workspace_id = '9d000000-0000-4000-8000-000000000001' and id = 'activity-task';

update public.tasks set status = status
where workspace_id = '9d000000-0000-4000-8000-000000000001' and id = 'activity-task';

insert into public.operational_exceptions (workspace_id, id, title, description, severity, status, owner)
values ('9d000000-0000-4000-8000-000000000001', 'activity-exception', 'Vendor delay', '', 'critical', 'open', 'Ops');

update public.operational_exceptions set owner = 'Incident lead'
where workspace_id = '9d000000-0000-4000-8000-000000000001' and id = 'activity-exception';

insert into public.accounts (workspace_id, id, name, industry, owner, health)
values ('9d000000-0000-4000-8000-000000000001', 'activity-account', 'Northwind', 'Retail', 'Sales', 'healthy');

reset role;

select extensions.is(
  (select count(*)::integer from public.operational_activity where entity_type = 'task' and entity_id = 'activity-task'),
  2,
  'task creation and meaningful update are recorded; no-op update is suppressed'
);
select extensions.is(
  (select changed_fields -> 'status' ->> 'old' from public.operational_activity where entity_type = 'task' and entity_id = 'activity-task' and action = 'updated'),
  'todo',
  'task update stores the previous value'
);
select extensions.is(
  (select count(*)::integer from public.operational_activity where entity_type = 'exception' and entity_id = 'activity-exception'),
  2,
  'exception creation and reassignment are recorded'
);
select extensions.is(
  (select changed_fields -> 'owner' ->> 'new' from public.operational_activity where entity_type = 'exception' and entity_id = 'activity-exception' and action = 'updated'),
  'Incident lead',
  'exception update stores the new owner'
);
select extensions.is(
  (select count(*)::integer from public.operational_activity where entity_type = 'account' and entity_id = 'activity-account'),
  1,
  'account creation is included in the unified timeline'
);
select extensions.ok(
  (select bool_and(actor_id = '9c000000-0000-4000-8000-000000000001'::uuid)
   from public.operational_activity where workspace_id = '9d000000-0000-4000-8000-000000000001'),
  'all records retain the authenticated actor'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '9c000000-0000-4000-8000-000000000002', true);
select extensions.is(
  (select count(*)::integer from public.operational_activity where workspace_id = '9d000000-0000-4000-8000-000000000001'),
  5,
  'workspace viewer can read unified activity'
);
select set_config('request.jwt.claim.sub', '9c000000-0000-4000-8000-000000000003', true);
select extensions.is(
  (select count(*)::integer from public.operational_activity where workspace_id = '9d000000-0000-4000-8000-000000000001'),
  0,
  'non-member cannot read workspace activity'
);
reset role;

select extensions.ok(
  not has_table_privilege('authenticated', 'public.operational_activity', 'INSERT')
  and not has_table_privilege('authenticated', 'public.operational_activity', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.operational_activity', 'DELETE'),
  'authenticated users cannot write or delete audit rows directly'
);

select * from extensions.finish();
rollback;
