# Shared storage and security

## Current implementation status

OpsFlow is a static React + TypeScript application hosted on GitHub Pages. Supabase provides email/password authentication and workspace-scoped PostgreSQL data protected by row-level security (RLS).

The following application and database changes are merged to `main`:

- Authenticated users can load the workspaces they belong to and switch between them.
- Tasks and operational exceptions are read and updated within the selected workspace.
- Workspace ownership and membership changes are protected by a dedicated owner-only ownership-transfer function.
- Workspace-scoped accounts have typed reads, editor create/update controls, and owner/admin-only delete controls.
- Mutations verify the returned database rows before updating the interface.
- Disposable local Supabase migrations and pgTAP tests run in GitHub Actions.

**Hosted Supabase activation and validation are still outstanding.** In particular, the account migration `supabase/migrations/202611250001_workspace_accounts.sql` has not been applied to the hosted project. The checked-in migrations and local CI tests do not prove that the hosted project has the same schema or policies. Do not describe the deployed account workflows as live-validated.

## Data boundaries

| Area | Current source and status |
| --- | --- |
| Authentication and workspace memberships | Supabase; hosted multi-identity validation pending |
| Tasks and task status | Workspace-scoped Supabase tables; hosted authorization validation pending |
| Operational exceptions and status | Workspace-scoped Supabase tables; hosted authorization validation pending |
| Accounts | Application support merged; hosted accounts migration not yet applied |
| KPI summaries and recent activity | Illustrative sample data, not live reporting |

Do not enter real customer, confidential, or sensitive business information until hosted authorization, session security, and operational recovery have been reviewed and validated.

## Database model

The migrations in `supabase/migrations/` are additive and are intended to be applied in order:

1. `202610180001_shared_workspace.sql` — workspaces, memberships, tasks, operational exceptions, and baseline RLS policies.
2. `202611170001_secure_workspace_ownership.sql` — restricts generic ownership and membership mutations and adds the owner-only `transfer_workspace_ownership(target_workspace_id, new_owner_id)` function.
3. `202611250001_workspace_accounts.sql` — adds workspace-scoped accounts, role-aware RLS, and composite workspace/account foreign keys for tasks and exceptions.
4. `202612230001_automation_foundation.sql` — on `feat/automation-foundation` only; adds workspace-scoped automation rules, a private event outbox, execution-history records, and transactional event capture. It is not merged or applied to hosted Supabase.

Workspace roles are `owner`, `admin`, `member`, and `viewer`. The database policies—not interface controls—are the security boundary. The interface also hides or disables operations that the current role cannot perform, but direct API requests must be tested independently.

The account migration preserves existing task/exception account references by adding its composite foreign keys as `NOT VALID`. PostgreSQL still enforces those constraints for new and changed references. The account table permits workspace members to read, editors to create/update, and owners/admins to delete. Viewers remain read-only.

## Automation execution boundary

The initial automation schema is being developed on `feat/automation-foundation`. It records compact events when task status changes, exceptions are created or change status, and account health changes. Automation rules are configurable only by workspace owners/admins. The event outbox is not readable or writable by authenticated browser users; execution-history writes are also reserved for a trusted server-side worker.

No worker, rule evaluator, action executor, scheduler, or external integration is implemented yet. The schema and triggers alone do not execute automations. The next milestone is a server-side worker with atomic event claiming, idempotency, bounded retries, and a strict internal-action allowlist. Keep the new migration off hosted Supabase until it has passed disposable local tests and receives separate explicit authorization for hosted rollout.

## Local development

Requirements: Node.js 22 or a compatible supported version, npm, Docker, and the Supabase CLI for database tests.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Set only the public Supabase project URL and publishable/anon key in `.env.local`:

```dotenv
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

Run application checks:

```bash
npm run build
npm test
npm run lint
```

Run database regression tests against a disposable local Supabase stack:

```bash
supabase start -x studio,mailpit,imgproxy,edge-runtime,logflare,vector,postgres-meta,supavisor
supabase test db
supabase stop --no-backup
```

The database workflow in GitHub Actions uses this disposable local environment. It does not connect to or modify the hosted Supabase project.

## Hosted setup and rollout boundary

The deployed frontend receives `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from GitHub Actions repository variables. These are public browser configuration values, not privileged secrets.

**Never put a Supabase `service_role` key in browser code, `VITE_*` variables, GitHub Pages, or this repository.** RLS must protect all workspace records.

Hosted database changes require separate explicit authorization. Before applying migrations to the hosted project:

1. Confirm the target Supabase project and current migration state.
2. Review the complete pending migration sequence and take an appropriate backup.
3. Obtain explicit authorization for the hosted schema change.
4. Apply the migrations using the project's approved deployment process.
5. Validate the result with separate test identities for owner, admin, member, viewer, and non-member roles.
6. Verify direct API requests as well as the visible application behavior.

No hosted migration is authorized by a successful CI run, a merge to `main`, or a successful GitHub Pages deployment.

## Authentication and session storage

The application stores access and refresh tokens in browser `localStorage`. This is a client-side trade-off: JavaScript executing in the page can access those tokens. Do not use this deployment for sensitive production records until the session-storage threat model, authentication recovery flows, and hosted configuration have been reviewed.

The app refreshes an expiring session when making authenticated requests and clears local session state on sign-out. This does not replace a full review of token revocation, compromised-session response, password recovery, and email-confirmation settings.

Within a browser tab, concurrent requests that encounter the same expiring refresh token share one in-flight refresh operation. This avoids competing refresh-token rotations during parallel workspace and automation requests. A completed refresh is persisted only while the same session is still present, so a delayed refresh does not restore local session state after sign-out. This is a per-tab safeguard; it does not coordinate separate tabs or replace the broader localStorage threat-model review.

## Validation checklist

### Implemented in the repository

- [x] Workspace-scoped task and exception schema with RLS.
- [x] Workspace ownership and membership hardening.
- [x] Owner-only atomic ownership transfer.
- [x] Workspace selector based on authenticated memberships.
- [x] Workspace-scoped account schema and role-aware policies.
- [x] Composite foreign keys preventing new cross-workspace account references.
- [x] Typed account reads and role-aware account create/update/delete workflows.
- [x] Mutation-response verification before local UI state changes.
- [x] Disposable local Supabase migration and pgTAP tests in GitHub Actions.

### Still requires hosted validation

- [ ] Obtain explicit authorization before applying pending migrations to hosted Supabase.
- [ ] Verify anonymous requests cannot read or modify workspace data.
- [ ] Verify owner, admin, member, viewer, and non-member access using distinct hosted test identities.
- [ ] Verify direct API attempts to change `owner_id`, self-promote, promote another member, or remove/change the owner membership are denied.
- [ ] Verify account create/update/delete permissions and cross-workspace account-reference isolation.
- [ ] Verify shared updates across separate browser sessions.
- [ ] Review session-token storage, password recovery, email confirmation, and session revocation behavior.
- [ ] Smoke-test the deployed site on desktop and mobile, including keyboard focus and loading/error states.

Until these checks are complete, OpsFlow remains a deployed portfolio MVP rather than a production-validated multi-user operations system.
