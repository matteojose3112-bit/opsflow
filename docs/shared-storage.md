# Shared storage and security

## Current implementation status

OpsFlow is a static React + TypeScript application hosted on GitHub Pages. Supabase provides email/password authentication and workspace-scoped PostgreSQL data protected by row-level security (RLS).

The following application and database changes are merged to `main`:

- Authenticated users can load the workspaces they belong to and switch between them.
- Tasks and operational exceptions are read and updated within the selected workspace.
- Workspace ownership and membership changes are protected by a dedicated owner-only ownership-transfer function.
- Workspace-scoped accounts have typed reads, editor create/update controls, and owner/admin-only delete controls.
- Account, task, and exception changes are captured by the unified append-only operational activity ledger in the repository schema and shown in the dashboard activity panel when that migration is installed.
- Mutations verify the returned database rows before updating the interface.
- Disposable local Supabase migrations and pgTAP tests run in GitHub Actions.

**The initial workspace, ownership-security, and account migrations have been applied to the confirmed hosted Supabase project.** The initial OpsFlow workspace and owner membership were created, and sign-in plus dashboard loading were smoke-tested on the deployed application. Hosted role/isolation validation and account CRUD verification with separate test identities remain outstanding. The automation migrations have not been applied to the hosted project. Local CI results do not replace direct hosted authorization tests.

## Data boundaries

| Area | Current source and status |
| --- | --- |
| Authentication and workspace memberships | Supabase; hosted multi-identity validation pending |
| Tasks and task status | Workspace-scoped Supabase tables; hosted authorization validation pending |
| Operational exceptions and status | Workspace-scoped Supabase tables; hosted authorization validation pending |
| Accounts | Hosted schema applied; account CRUD and role validation with separate identities pending |
| Current-state KPI summaries | Calculated from loaded workspace tasks, exceptions, and account health; not target attainment |
| Unified activity history and reporting | Repository schema/UI implemented and disposable-CI tested; migration not applied to hosted Supabase |

Do not enter real customer, confidential, or sensitive business information until hosted authorization, session security, and operational recovery have been reviewed and validated.

## Database model

The migrations in `supabase/migrations/` are additive and are intended to be applied in order:

1. `202610180001_shared_workspace.sql` — workspaces, memberships, tasks, operational exceptions, and baseline RLS policies.
2. `202611170001_secure_workspace_ownership.sql` — restricts generic ownership and membership mutations and adds the owner-only `transfer_workspace_ownership(target_workspace_id, new_owner_id)` function.
3. `202611250001_workspace_accounts.sql` — adds workspace-scoped accounts, role-aware RLS, and composite workspace/account foreign keys for tasks and exceptions. This migration is applied to the confirmed hosted project.
4. `202612230001_automation_foundation.sql` — adds workspace-scoped automation rules, a private event outbox, execution-history records, and transactional event capture. Merged to `main`; not applied to hosted Supabase.
5. `202612230002_automation_worker.sql` — adds trusted worker claim, execution, and idempotency support. Merged to `main`; not applied to hosted Supabase.
6. `202612230003_automation_lease_ownership.sql` — adds per-claim lease ownership and stale-worker fencing. Merged to `main`; not applied to hosted Supabase.
7. `202612280001_automation_exception_loop_guard.sql` — prevents automation-created exceptions from recursively generating new automation events. Merged to `main`; not applied to hosted Supabase.
8. `202612280002_account_activity_audit.sql` — adds append-only account create/update/delete history and changed-field snapshots. Merged to `main`; not applied to hosted Supabase.\n9. `202612280003_exception_resolution.sql` — adds resolution notes, resolver identity, and resolution timestamps. Merged to `main`; not applied to hosted Supabase.\n10. `202612280004_operational_activity.sql` — adds the unified task/exception/account activity ledger used by the current timeline and reporting UI. Merged to `main`; not applied to hosted Supabase.

Workspace roles are `owner`, `admin`, `member`, and `viewer`. The database policies—not interface controls—are the security boundary. The interface also hides or disables operations that the current role cannot perform, but direct API requests must be tested independently.

The account migration preserves existing task/exception account references by adding its composite foreign keys as `NOT VALID`. PostgreSQL still enforces those constraints for new and changed references. The account table permits workspace members to read, editors to create/update, and owners/admins to delete. Viewers remain read-only.

## Automation execution boundary

The automation implementation is merged to `main`. It includes workspace-scoped rules, a private transactional event outbox, execution history, a trusted Supabase Edge Function worker, atomic claims, expiring leases with stale-worker fencing, bounded retries, idempotent internal actions, and the Automation Center UI. Owners/admins manage rules; workspace members can inspect run history. The worker supports only the allowlisted internal actions to create tasks and exceptions.

**Hosted automation is not active.** The four automation migrations have not been applied to hosted Supabase; the Edge Function is not deployed, no worker secret is configured, and no scheduler is active. Follow `docs/automation-validation.md` to complete disposable local end-to-end validation first. Any hosted staging migration, function deployment, secret configuration, or scheduler setup requires a separate confirmed staging project and explicit authorization.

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

- [ ] Obtain explicit authorization before applying the four pending automation migrations to a confirmed hosted staging project.
- [ ] Verify anonymous requests cannot read or modify workspace data.
- [ ] Verify owner, admin, member, viewer, and non-member access using distinct hosted test identities.
- [ ] Verify direct API attempts to change `owner_id`, self-promote, promote another member, or remove/change the owner membership are denied.
- [ ] Verify account create/update/delete permissions and cross-workspace account-reference isolation with separate hosted test identities.
- [ ] Complete local end-to-end automation validation before considering a separately authorized staging pilot.
- [ ] Keep hosted automation migrations, Edge Function deployment, worker secret, and scheduler inactive until staging authorization and validation gates are met.
- [ ] Verify shared updates across separate browser sessions.
- [ ] Review session-token storage, password recovery, email confirmation, and session revocation behavior.
- [ ] Smoke-test the deployed site on desktop and mobile, including keyboard focus and loading/error states.

Until these checks are complete, OpsFlow remains a deployed portfolio MVP rather than a production-validated multi-user operations system.


The unified operational activity ledger is defined in `202612280004_operational_activity.sql`; it remains unapplied to hosted Supabase until a confirmed staging environment and separate authorization are available.


## Reporting and activity-history boundary

The dashboard's operational reporting compares recorded activity in the latest rolling 30-day window with the preceding 30-day window and displays weekly/entity/action breakdowns. It reads the append-only `operational_activity` ledger; it does not infer or fabricate history from current records. The ledger migration is `202612280004_operational_activity.sql` and remains unapplied to hosted Supabase. Consequently, hosted historical reporting is not populated until that migration is deliberately applied and new events are recorded.

The earlier `202612280002_account_activity_audit.sql` migration is also pending on the hosted project. The current unified timeline/reporting implementation is based on `operational_activity`, not on a claim that the older account-only audit migration is already live.
