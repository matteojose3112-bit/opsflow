# Shared storage and security

## Current implementation status

OpsFlow is a React + TypeScript application hosted on GitHub Pages. Supabase provides email/password authentication and workspace-scoped PostgreSQL data protected by row-level security (RLS).

The following foundation is merged to `main` and deployed:

- Authenticated users can load workspaces they belong to and switch between them.
- Tasks and operational exceptions are read and updated within the selected workspace.
- Workspace ownership and membership changes are protected by owner-only ownership-transfer logic.
- Workspace-scoped accounts have typed reads, editor create/update controls, and owner/admin-only delete controls.
- Mutations verify returned database rows before updating interface state.
- The application includes an append-only operational activity ledger, historical reporting UI, exception resolution metadata, and a workspace-scoped automation engine.

**Hosted foundation:** the initial workspace, ownership-security, and account migrations have been applied to the confirmed hosted Supabase project. The initial OpsFlow workspace and owner membership were created, and sign-in plus dashboard loading were smoke-tested.

**Not hosted-active:** the account-audit, exception-resolution, and unified operational-activity migrations have not been applied to hosted Supabase. The four automation migrations have not been applied; the Edge Function worker is not deployed, no worker secret is configured, and no scheduler is active. Hosted multi-identity authorization and account CRUD validation remain outstanding.

## Data and verification boundaries

| Area | Current source and status |
| --- | --- |
| Authentication and memberships | Supabase; initial hosted setup smoke-tested, multi-identity validation pending |
| Tasks and exceptions | Workspace-scoped Supabase tables; hosted authorization validation pending |
| Accounts | Hosted schema applied; separate-identity CRUD and role validation pending |
| Current-state metrics | Calculated from loaded tasks, exceptions, and account health; not target attainment |
| Unified activity timeline and reporting | Implemented in app; `operational_activity` migration locally tested but not applied to hosted Supabase |
| Exception resolution notes and resolver metadata | Implemented; migration locally tested but not applied to hosted Supabase |
| Internal automation | Implemented and end-to-end tested against disposable CI infrastructure; hosted activation pending |
| External integrations | Not implemented/enabled |

Do not enter real customer, confidential, or sensitive business information until hosted authorization, session security, and operational recovery have been reviewed and validated.

## Database migrations

Migrations in `supabase/migrations/` are additive and intended to be applied in order:

1. `202610180001_shared_workspace.sql` — workspaces, memberships, tasks, operational exceptions, and baseline RLS policies. Applied to hosted Supabase.
2. `202611170001_secure_workspace_ownership.sql` — restricts generic ownership/membership mutations and adds owner-only atomic ownership transfer. Applied to hosted Supabase.
3. `202611250001_workspace_accounts.sql` — workspace-scoped accounts, role-aware RLS, and composite workspace/account foreign keys. Applied to hosted Supabase.
4. `202612230001_automation_foundation.sql` — workspace automation rules, private event outbox, execution history, and transactional event capture. Not applied to hosted Supabase.
5. `202612230002_automation_worker.sql` — trusted worker claim, execution, and idempotency support. Not applied to hosted Supabase.
6. `202612230003_automation_lease_ownership.sql` — per-claim lease ownership and stale-worker fencing. Not applied to hosted Supabase.
7. `202612280001_automation_exception_loop_guard.sql` — prevents automation-created exceptions from recursively generating new automation events. Not applied to hosted Supabase.
8. `202612280002_account_activity_audit.sql` — append-only account create/update/delete audit history. Not applied to hosted Supabase.
9. `202612280003_exception_resolution.sql` — resolution notes, authenticated resolver identity, and resolution timestamps. Not applied to hosted Supabase.
10. `202612280004_operational_activity.sql` — unified task/exception/account activity ledger used by the current timeline and reporting UI. Not applied to hosted Supabase.

Workspace roles are `owner`, `admin`, `member`, and `viewer`. Database policies—not interface controls—are the security boundary. The interface hides or disables operations the current role cannot perform, but direct API requests must be tested independently.

The account migration preserves existing task/exception account references by adding composite foreign keys as `NOT VALID`. PostgreSQL still enforces those constraints for new and changed references. Account records are readable by workspace members, writable by editors, and deletable by owners/admins. Viewers remain read-only.

## Activity history and reporting

The dashboard's reporting panel compares recorded activity in the latest rolling 30-day window with the preceding 30-day window and displays weekly, entity, and action breakdowns. It reads the append-only `operational_activity` ledger; it does not infer or fabricate history from current records.

The ledger migration is `202612280004_operational_activity.sql` and remains unapplied to hosted Supabase. Hosted historical reporting therefore remains unpopulated until that migration is deliberately applied and new events are recorded. The older account-only audit migration (`202612280002_account_activity_audit.sql`) is also pending; it is not a substitute for the unified ledger used by the current timeline/reporting implementation.

## Automation execution boundary

The internal automation implementation includes workspace-scoped rules, a private transactional event outbox, execution history, a trusted Supabase Edge Function worker, atomic claims, expiring leases with stale-worker fencing, bounded retries, idempotent internal actions, and the Automation Center UI.

Owners/admins manage rules; workspace members can inspect run history. The worker supports only allowlisted internal actions to create tasks and exceptions.

**Hosted automation is not active.** The four automation migrations have not been applied to hosted Supabase; the Edge Function is not deployed; no worker secret is configured; and no scheduler is active. The worker's full HTTP lifecycle—including task, exception, and account-health events plus controlled failure/retry—is exercised against disposable Supabase infrastructure in CI. CI does not connect to or modify hosted Supabase.

See [the automation architecture](./automation.md) and [validation runbook](./automation-validation.md) before making hosted changes.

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
supabase start
supabase test db
supabase stop --no-backup
```

The GitHub Actions database and worker integration workflows use disposable local infrastructure. They do not connect to the hosted Supabase project.

## Hosted setup and rollout boundary

The deployed frontend receives `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from GitHub Actions repository variables. These are public browser configuration values, not privileged secrets.

**Never put a Supabase `service_role` key in browser code, `VITE_*` variables, GitHub Pages, or this repository.** RLS must protect all workspace records.

Before applying migrations to a hosted staging project:

1. Confirm the target Supabase project reference in the dashboard. It must identify staging, not production.
2. Ensure the staging project contains no real customer data; take a recoverable backup or confirm it is disposable.
3. Review migration history and the exact pending migration sequence. Do not assume every repository migration is pending.
4. Link the CLI explicitly to the staging project and run a dry run; inspect the proposed changes.
5. Obtain separate explicit authorization for the hosted schema change.
6. Apply only the reviewed pending migrations using the approved deployment process.
7. Validate owner, admin, member, viewer, and non-member permissions with distinct test identities, including direct API requests.
8. Verify shared updates across separate browser sessions.

For automation staging, deploy the Edge Function only after its migrations are reviewed and applied. Configure a new high-entropy `AUTOMATION_WORKER_SECRET` as a server-side function secret. Keep the scheduler disabled until manual staging invocation, authentication rejection, idempotency, retry, and workspace-isolation checks pass.

No hosted migration is authorized by a successful CI run, a merge to `main`, or a successful GitHub Pages deployment.

## Authentication and session storage

The application stores access and refresh tokens in browser `localStorage`. This is a client-side trade-off: JavaScript executing in the page can access those tokens. Do not use this deployment for sensitive production records until the session-storage threat model, authentication recovery flows, and hosted configuration have been reviewed.

The app refreshes an expiring session when making authenticated requests and clears local session state on sign-out. Within a browser tab, concurrent requests that encounter the same expiring refresh token share one in-flight refresh operation. A completed refresh is persisted only while the same session is still present, so a delayed refresh does not restore local session state after sign-out. This is a per-tab safeguard; it does not coordinate separate tabs or replace a full review of token revocation, compromised-session response, password recovery, and email-confirmation settings.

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
- [x] Append-only operational activity ledger and reporting interface.
- [x] Exception resolution metadata and authorization tests.
- [x] Internal automation worker, retry, idempotency, and event-type integration tests.

### Still requires hosted validation

- [ ] Verify anonymous requests cannot read or modify workspace data.
- [ ] Verify owner, admin, member, viewer, and non-member access using distinct hosted test identities.
- [ ] Verify direct API attempts to change `owner_id`, self-promote, promote another member, or remove/change the owner membership are denied.
- [ ] Verify account create/update/delete permissions and cross-workspace account-reference isolation.
- [ ] Apply pending audit/activity and exception-resolution migrations only to an explicitly authorized staging project.
- [ ] Validate shared updates across separate browser sessions.
- [ ] Complete local UI checks for automation rule creation, trigger execution, and run-history presentation.
- [ ] Apply automation migrations to an explicitly authorized staging project; deploy the worker and configure its secret only after review.
- [ ] Manually validate staging worker execution, retries, idempotency, and workspace isolation before enabling a scheduler.
- [ ] Review session-token storage, password recovery, email confirmation, and session revocation behavior.
- [ ] Smoke-test desktop/mobile layouts, keyboard focus, loading, empty, and error states.

Until these checks are complete, OpsFlow remains a deployed portfolio MVP rather than a production-validated multi-user operations system.
