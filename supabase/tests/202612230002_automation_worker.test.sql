-- Run with: supabase test db
-- Trusted automation worker claims, action idempotency, and role boundaries.
create extension if not exists pgtap with schema extensions;

begin;
select extensions.plan(16);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values (
  '70000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
  'automation-worker-owner@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()
) on conflict (id) do nothing;

insert into public.workspaces (id, name, owner_id)
values ('71000000-0000-4000-8000-000000000001', 'Worker test workspace', '70000000-0000-4000-8000-000000000001');

insert into public.workspace_members (workspace_id, user_id, role)
values ('71000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000001', 'owner');

insert into public.tasks (workspace_id, id, title, status, priority, owner, due_date)
values ('71000000-0000-4000-8000-000000000001', 'worker-source-task', 'Source task', 'todo', 'medium', 'Owner', current_date + 1);

set local role authenticated;
select set_config('request.jwt.claim.sub', '70000000-0000-4000-8000-000000000001', true);
select extensions.lives_ok(
  $$insert into public.automation_rules (workspace_id, name, trigger_type, conditions, actions, created_by)
    values ('71000000-0000-4000-8000-000000000001', 'Create follow-up', 'task.status_changed',
      '{"new_status":"blocked"}'::jsonb, '[{"type":"create_task","title":"Automation follow-up"}]'::jsonb,
      '70000000-0000-4000-8000-000000000001')$$,
  'owner can define a task follow-up rule'
);
select extensions.lives_ok(
  $$update public.tasks set status = 'blocked'
    where workspace_id = '71000000-0000-4000-8000-000000000001' and id = 'worker-source-task'$$,
  'task transition creates an outbox event'
);
reset role;

select set_config('test.worker_event_id', (
  select id::text from public.automation_events
  where workspace_id = '71000000-0000-4000-8000-000000000001'
  order by created_at desc limit 1
), true);
select set_config('test.worker_rule_id', (
  select id::text from public.automation_rules
  where workspace_id = '71000000-0000-4000-8000-000000000001'
  limit 1
), true);

set local role service_role;
select extensions.is(
  (select count(*)::integer from public.claim_automation_events(5, 120, 5)),
  1,
  'trusted worker atomically claims the pending event'
);
select extensions.is(
  (select attempt_count from public.automation_events
   where id = current_setting('test.worker_event_id')::uuid),
  1,
  'claim increments the attempt counter'
);
select set_config('test.old_lease_token', (
  select lease_token::text from public.automation_events
  where id = current_setting('test.worker_event_id')::uuid
), true);
update public.automation_events
set locked_at = now() - interval '5 minutes'
where id = current_setting('test.worker_event_id')::uuid;
select extensions.is(
  (select count(*)::integer from public.claim_automation_events(5, 120, 5)),
  1,
  'worker can reclaim an expired lease'
);
select extensions.isnt(
  (select lease_token::text from public.automation_events
   where id = current_setting('test.worker_event_id')::uuid),
  current_setting('test.old_lease_token'),
  'reclaim rotates the lease ownership token'
);
select extensions.is(
  public.complete_automation_event(
    '71000000-0000-4000-8000-000000000001',
    current_setting('test.worker_event_id')::uuid,
    current_setting('test.old_lease_token')::uuid
  ),
  false,
  'stale worker cannot complete a reclaimed event'
);
select extensions.is(
  public.fail_automation_event(
    '71000000-0000-4000-8000-000000000001',
    current_setting('test.worker_event_id')::uuid,
    current_setting('test.old_lease_token')::uuid,
    'stale worker failure'
  ),
  null::text,
  'stale worker cannot fail a reclaimed event'
);
select extensions.throws_ok(
  $$select public.execute_automation_action(
    '71000000-0000-4000-8000-000000000001',
    current_setting('test.worker_event_id')::uuid,
    current_setting('test.old_lease_token')::uuid,
    current_setting('test.worker_rule_id')::uuid,
    0,
    '{"type":"create_task","title":"Stale worker action"}'::jsonb
  )$$,
  '22023',
  'Automation event lease was lost.',
  'stale worker cannot execute an action after lease recovery'
);

select extensions.throws_ok(
  $$select public.execute_automation_action(
    '71000000-0000-4000-8000-000000000001',
    current_setting('test.worker_event_id')::uuid,
    (select lease_token from public.automation_events where id = current_setting('test.worker_event_id')::uuid),
    current_setting('test.worker_rule_id')::uuid,
    0,
    '{"type":"create_task","title":"Invalid date action","due_date":"2025-02-29"}'::jsonb
  )$$,
  '22008',
  null,
  'database action RPC rejects impossible calendar dates'
);

select extensions.lives_ok(
  $$select public.execute_automation_action(
    '71000000-0000-4000-8000-000000000001',
    current_setting('test.worker_event_id')::uuid,
    (select lease_token from public.automation_events where id = current_setting('test.worker_event_id')::uuid),
    current_setting('test.worker_rule_id')::uuid,
    0,
    '{"type":"create_task","title":"Automation follow-up"}'::jsonb
  )$$,
  'trusted worker can execute an allowlisted action'
);
select extensions.lives_ok(
  $$select public.execute_automation_action(
    '71000000-0000-4000-8000-000000000001',
    current_setting('test.worker_event_id')::uuid,
    (select lease_token from public.automation_events where id = current_setting('test.worker_event_id')::uuid),
    current_setting('test.worker_rule_id')::uuid,
    0,
    '{"type":"create_task","title":"Automation follow-up"}'::jsonb
  )$$,
  'repeating the same action is idempotent'
);
select extensions.throws_ok(
  $$select public.execute_automation_action(
    '71000000-0000-4000-8000-000000000001',
    current_setting('test.worker_event_id')::uuid,
    (select lease_token from public.automation_events where id = current_setting('test.worker_event_id')::uuid),
    current_setting('test.worker_rule_id')::uuid,
    0,
    '{"type":"create_task","title":"Changed follow-up"}'::jsonb
  )$$,
  '22023',
  'Automation rule action changed during retry; manual review is required.',
  'retry rejects a changed action payload instead of reusing its receipt'
);
select extensions.is(
  (select count(*)::integer from public.tasks
   where workspace_id = '71000000-0000-4000-8000-000000000001'
     and title = 'Automation follow-up'),
  1,
  'idempotent retry creates only one follow-up task'
);
select extensions.is(
  public.complete_automation_event(
    '71000000-0000-4000-8000-000000000001',
    current_setting('test.worker_event_id')::uuid,
    (select lease_token from public.automation_events where id = current_setting('test.worker_event_id')::uuid)
  ),
  true,
  'trusted worker can complete a claimed event'
);
reset role;

set local role authenticated;
select extensions.throws_ok(
  $$select public.claim_automation_events(5, 120, 5)$$,
  '42501',
  null,
  'authenticated browser roles cannot claim private events'
);
reset role;

select * from extensions.finish();
rollback;
