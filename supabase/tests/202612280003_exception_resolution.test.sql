-- Run with: supabase test db
-- Exception owner updates, resolution metadata, and workspace role enforcement.
create extension if not exists pgtap with schema extensions;

begin;
select extensions.plan(7);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('9a000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'exception-owner@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('9a000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'exception-viewer@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('9a000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'exception-outsider@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now())
on conflict (id) do nothing;

insert into public.workspaces (id, name, owner_id)
values ('9b000000-0000-4000-8000-000000000001', 'Exception lifecycle test', '9a000000-0000-4000-8000-000000000001');

insert into public.workspace_members (workspace_id, user_id, role)
values
  ('9b000000-0000-4000-8000-000000000001', '9a000000-0000-4000-8000-000000000001', 'owner'),
  ('9b000000-0000-4000-8000-000000000001', '9a000000-0000-4000-8000-000000000002', 'viewer');

set local role authenticated;
select set_config('request.jwt.claim.sub', '9a000000-0000-4000-8000-000000000001', true);

insert into public.operational_exceptions (
  workspace_id, id, title, description, severity, status, owner
) values (
  '9b000000-0000-4000-8000-000000000001',
  'exception-lifecycle-record',
  'Delayed handoff',
  'A handoff missed its expected window.',
  'high',
  'open',
  'Unassigned'
);

update public.operational_exceptions
   set owner = 'Operations lead'
 where workspace_id = '9b000000-0000-4000-8000-000000000001'
   and id = 'exception-lifecycle-record';

update public.operational_exceptions
   set status = 'resolved', resolution_note = 'Partner confirmed receipt; handoff completed.'
 where workspace_id = '9b000000-0000-4000-8000-000000000001'
   and id = 'exception-lifecycle-record';

reset role;

select extensions.is(
  (select owner from public.operational_exceptions
   where workspace_id = '9b000000-0000-4000-8000-000000000001'
     and id = 'exception-lifecycle-record'),
  'Operations lead',
  'exception owner assignment is persisted'
);

select extensions.is(
  (select resolution_note from public.operational_exceptions
   where workspace_id = '9b000000-0000-4000-8000-000000000001'
     and id = 'exception-lifecycle-record'),
  'Partner confirmed receipt; handoff completed.',
  'resolution note is persisted'
);

select extensions.ok(
  (select resolved_at is not null
      and resolved_by = '9a000000-0000-4000-8000-000000000001'::uuid
   from public.operational_exceptions
   where workspace_id = '9b000000-0000-4000-8000-000000000001'
     and id = 'exception-lifecycle-record'),
  'resolution records timestamp and authenticated actor'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '9a000000-0000-4000-8000-000000000002', true);
update public.operational_exceptions
   set owner = 'Unauthorized change'
 where workspace_id = '9b000000-0000-4000-8000-000000000001'
   and id = 'exception-lifecycle-record';
reset role;

select extensions.is(
  (select owner from public.operational_exceptions
   where workspace_id = '9b000000-0000-4000-8000-000000000001'
     and id = 'exception-lifecycle-record'),
  'Operations lead',
  'viewer cannot reassign an exception'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '9a000000-0000-4000-8000-000000000003', true);
select extensions.is(
  (select count(*)::integer from public.operational_exceptions
   where workspace_id = '9b000000-0000-4000-8000-000000000001'),
  0,
  'non-members cannot read exception records'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '9a000000-0000-4000-8000-000000000001', true);
update public.operational_exceptions
   set status = 'investigating'
 where workspace_id = '9b000000-0000-4000-8000-000000000001'
   and id = 'exception-lifecycle-record';
reset role;

select extensions.ok(
  (select resolution_note is null and resolved_at is null and resolved_by is null
   from public.operational_exceptions
   where workspace_id = '9b000000-0000-4000-8000-000000000001'
     and id = 'exception-lifecycle-record'),
  'reopening clears stale resolution context'
);

select extensions.throws_ok(
  $$insert into public.operational_exceptions (
      workspace_id, id, title, severity, status, owner
    ) values (
      '9b000000-0000-4000-8000-000000000001',
      'exception-missing-note',
      'Missing resolution note',
      'low',
      'resolved',
      'Operations lead'
    )$$,
  '22023',
  'A resolution note is required when resolving an exception',
  'database rejects a resolved exception without a resolution note'
);

select * from extensions.finish();
rollback;
