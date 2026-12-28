-- Run with: supabase test db
-- Append-only account activity, changed-field snapshots, and workspace visibility.
create extension if not exists pgtap with schema extensions;

begin;
select extensions.plan(11);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('8a000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'account-audit-owner@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('8a000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'account-audit-viewer@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('8a000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'account-audit-outsider@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now())
on conflict (id) do nothing;

insert into public.workspaces (id, name, owner_id)
values (
  '8b000000-0000-4000-8000-000000000001',
  'Account audit test workspace',
  '8a000000-0000-4000-8000-000000000001'
);

insert into public.workspace_members (workspace_id, user_id, role)
values
  ('8b000000-0000-4000-8000-000000000001', '8a000000-0000-4000-8000-000000000001', 'owner'),
  ('8b000000-0000-4000-8000-000000000001', '8a000000-0000-4000-8000-000000000002', 'viewer');

set local role authenticated;
select set_config('request.jwt.claim.sub', '8a000000-0000-4000-8000-000000000001', true);

insert into public.accounts (workspace_id, id, name, industry, owner, health)
values (
  '8b000000-0000-4000-8000-000000000001',
  'account-audit-record',
  'Audit Test Account',
  'Technology',
  'Original owner',
  'healthy'
);

update public.accounts
set owner = 'New owner', health = 'critical'
where workspace_id = '8b000000-0000-4000-8000-000000000001'
  and id = 'account-audit-record';

-- Same-value updates should not add noise to the audit trail.
update public.accounts
set health = health
where workspace_id = '8b000000-0000-4000-8000-000000000001'
  and id = 'account-audit-record';

delete from public.accounts
where workspace_id = '8b000000-0000-4000-8000-000000000001'
  and id = 'account-audit-record';

reset role;

select extensions.is(
  (select count(*)::integer from public.account_activity
   where workspace_id = '8b000000-0000-4000-8000-000000000001'
     and action = 'created'
     and account_id = 'account-audit-record'),
  1,
  'account creation creates one audit record'
);

select extensions.is(
  (select changed_fields -> 'name' ->> 'new' from public.account_activity
   where workspace_id = '8b000000-0000-4000-8000-000000000001'
     and action = 'created'
     and account_id = 'account-audit-record'),
  'Audit Test Account',
  'creation audit captures the account name snapshot'
);

select extensions.ok(
  (select changed_fields -> 'health' ->> 'old' = 'healthy'
      and changed_fields -> 'health' ->> 'new' = 'critical'
      and changed_fields -> 'owner' ->> 'old' = 'Original owner'
      and changed_fields -> 'owner' ->> 'new' = 'New owner'
   from public.account_activity
   where workspace_id = '8b000000-0000-4000-8000-000000000001'
     and action = 'updated'
     and account_id = 'account-audit-record'),
  'update audit records only the changed old/new values'
);

select extensions.is(
  (select count(*)::integer from public.account_activity
   where workspace_id = '8b000000-0000-4000-8000-000000000001'
     and action = 'updated'
     and account_id = 'account-audit-record'),
  1,
  'unchanged account values do not create duplicate audit records'
);

select extensions.is(
  (select changed_fields ->> 'name' from public.account_activity
   where workspace_id = '8b000000-0000-4000-8000-000000000001'
     and action = 'deleted'
     and account_id = 'account-audit-record'),
  'Audit Test Account',
  'deletion audit preserves the deleted account snapshot'
);

select extensions.is(
  (select count(*)::integer from public.account_activity
   where workspace_id = '8b000000-0000-4000-8000-000000000001'
     and actor_id = '8a000000-0000-4000-8000-000000000001'),
  3,
  'audit records retain the authenticated actor'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '8a000000-0000-4000-8000-000000000002', true);
select extensions.is(
  (select count(*)::integer from public.account_activity
   where workspace_id = '8b000000-0000-4000-8000-000000000001'),
  3,
  'workspace viewers can read account audit history'
);

select set_config('request.jwt.claim.sub', '8a000000-0000-4000-8000-000000000003', true);
select extensions.is(
  (select count(*)::integer from public.account_activity
   where workspace_id = '8b000000-0000-4000-8000-000000000001'),
  0,
  'non-members cannot read another workspace account audit history'
);

reset role;

select extensions.ok(
  not has_table_privilege('authenticated', 'public.account_activity', 'INSERT'),
  'authenticated users cannot insert audit records directly'
);

select extensions.ok(
  not has_table_privilege('authenticated', 'public.account_activity', 'UPDATE'),
  'authenticated users cannot modify existing audit records'
);

select extensions.ok(
  not has_table_privilege('authenticated', 'public.account_activity', 'DELETE'),
  'authenticated users cannot delete audit records'
);

select * from extensions.finish();
rollback;
