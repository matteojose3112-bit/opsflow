-- Workspace-scoped account change audit history.
-- Additive only; hosted application requires a separate reviewed migration.

create table if not exists public.account_activity (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  account_id text not null,
  account_name text not null,
  action text not null check (action in ('created', 'updated', 'deleted')),
  actor_id uuid references auth.users(id) on delete set null,
  changed_fields jsonb not null default '{}'::jsonb
    check (jsonb_typeof(changed_fields) = 'object'),
  created_at timestamptz not null default now(),
  primary key (workspace_id, id)
);

create index if not exists account_activity_workspace_created_idx
  on public.account_activity (workspace_id, created_at desc);

alter table public.account_activity enable row level security;

drop policy if exists "Members can read account activity" on public.account_activity;
create policy "Members can read account activity" on public.account_activity
for select to authenticated
using (public.is_workspace_member(workspace_id));

-- Activity is written only by the trusted trigger. Workspace members can read,
-- but cannot insert, update, or delete audit records.
revoke all on public.account_activity from public, anon, authenticated;
grant select on public.account_activity to authenticated;

create or replace function public.capture_account_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  changes jsonb;
  actor uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    changes := jsonb_build_object(
      'name', jsonb_build_object('new', new.name),
      'industry', jsonb_build_object('new', new.industry),
      'owner', jsonb_build_object('new', new.owner),
      'health', jsonb_build_object('new', new.health)
    );

    insert into public.account_activity (
      workspace_id, account_id, account_name, action, actor_id, changed_fields
    ) values (
      new.workspace_id, new.id, new.name, 'created', actor, changes
    );
    return new;
  elsif tg_op = 'UPDATE' then
    changes := jsonb_strip_nulls(jsonb_build_object(
      'name', case when old.name is distinct from new.name
        then jsonb_build_object('old', old.name, 'new', new.name) end,
      'industry', case when old.industry is distinct from new.industry
        then jsonb_build_object('old', old.industry, 'new', new.industry) end,
      'owner', case when old.owner is distinct from new.owner
        then jsonb_build_object('old', old.owner, 'new', new.owner) end,
      'health', case when old.health is distinct from new.health
        then jsonb_build_object('old', old.health, 'new', new.health) end
    ));

    if changes = '{}'::jsonb then
      return new;
    end if;

    insert into public.account_activity (
      workspace_id, account_id, account_name, action, actor_id, changed_fields
    ) values (
      new.workspace_id, new.id, new.name, 'updated', actor, changes
    );
    return new;
  else
    changes := jsonb_build_object(
      'name', old.name,
      'industry', old.industry,
      'owner', old.owner,
      'health', old.health
    );

    insert into public.account_activity (
      workspace_id, account_id, account_name, action, actor_id, changed_fields
    ) values (
      old.workspace_id, old.id, old.name, 'deleted', actor, changes
    );
    return old;
  end if;
end;
$$;

revoke all on function public.capture_account_activity() from public, anon, authenticated;

drop trigger if exists accounts_capture_activity on public.accounts;
create trigger accounts_capture_activity
after insert or update or delete on public.accounts
for each row execute function public.capture_account_activity();

comment on table public.account_activity is
  'Append-only workspace-scoped audit history for account creation, changes, and deletion.';
