# OpsFlow

**Operational clarity, every day.**

OpsFlow is a multi-workspace operations dashboard for turning day-to-day business activity into clear priorities. It brings task ownership, deadlines, operational exceptions, account context, and performance indicators into one interface.

## Project overview

**Problem:** Growing teams often manage tasks, operational exceptions, ownership, and account context across disconnected tools, making it harder to see what needs attention and who is responsible.

**Solution:** OpsFlow brings operational tasks, exceptions, workspace membership, account context, and internal workflow automation into a workspace-oriented dashboard. Shared task and exception operations use Supabase authentication and row-level security.

**Who benefits:** Small-business operators, operations managers, team leads, and service teams that need clearer task ownership, exception triage, and repeatable internal processes.

**Key features:** Task and exception management; priorities and due dates; workspace switching; role-aware access; Supabase-backed records; account-management workflows; internal automation rules and execution history; trusted worker foundation.

**Technologies:** React, TypeScript, Vite, Supabase Auth, PostgreSQL, row-level security, GitHub Actions, and GitHub Pages.

**Screenshots:** [Open the live application](https://matteojose3112-bit.github.io/opsflow/). Dedicated screenshots are not yet committed; capture the dashboard, task/exception workflow, and Automation Center using synthetic data. Hosted Supabase activation and multi-identity validation remain outstanding, so screenshots must not imply those checks have passed.



**Live app:** [Open OpsFlow](https://matteojose3112-bit.github.io/opsflow/)  
**Project approach:** Learn → Build → Test → Understand → Improve → Repeat

## Current status

**Deployed portfolio MVP · Internal automation implementation merged to main · Hosted Supabase activation and validation outstanding**

The React + TypeScript application is deployed to GitHub Pages. Supabase Auth provides email/password authentication, and workspace-scoped task and operational-exception reads and status updates use PostgreSQL row-level security (RLS). Signed-in users can switch between workspaces they belong to; the selector displays their role and reloads the selected workspace's tasks and exceptions.

The ownership-hardening, multi-workspace, account-management, and internal automation changes are merged to `main`. Current-main CI and GitHub Pages deployment pass; the disposable local Supabase database workflow has passed 84 assertions on the automation lease-hardening code. These automated checks do not replace live validation against separate hosted test identities or a hosted staging project.

## Implemented

- Responsive operations dashboard with task ownership, priorities, due dates, overdue states, search, and status filters.
- Operational exception triage with severity, owner, description, and status updates.
- Email/password sign-up, sign-in, sign-out, session refresh, and workspace membership loading.
- Multi-workspace selector populated from the authenticated user's accessible memberships, with the user's role displayed.
- Workspace-scoped task and exception reloads when switching workspaces, with a visible error state on failure.
- Supabase-backed task and exception reads and status updates, scoped by workspace.
- Confirmed status writes: the client verifies the returned record ID and persisted status before updating dashboard state.
- Workspace ownership protections and an owner-only atomic `transfer_workspace_ownership` operation.
- RLS policies for workspace membership, task/exception access, and role-based editing/deletion.
- Viewer-role read-only restrictions enforced in the interface and database policies.
- Regression tests for malformed and mismatched mutation responses, cross-workspace access, and viewer write denial.
- Disposable local Supabase configuration and GitHub Actions database security workflow.
- Workspace-scoped automation rules and transactional event outbox for task, exception, and account-health events.
- Trusted server-side automation worker with atomic claims, lease-token fencing, bounded retries, validation, and idempotent internal task/exception actions.
- Automation Center for owner/admin rule management and workspace-member execution history.
- Local-first automation validation runbook; hosted activation remains gated.
- Reduced-motion and touch-device handling.
- GitHub Actions CI and GitHub Pages deployment configured for the `/opsflow/` project path.

## Data boundaries

OpsFlow currently combines shared operational records with illustrative dashboard data. The account schema, policies, typed reads, and role-aware management controls were merged to `main` in PR #15 and included in the subsequent GitHub Pages deployment. The corresponding migration has **not** been applied to hosted Supabase, so the hosted database may not yet contain the `accounts` table required by the deployed account workflows.

| Area | Current source |
| --- | --- |
| Workspaces and memberships | Supabase |
| Tasks and task status | Supabase workspace tables |
| Operational exceptions and status | Supabase workspace tables |
| Accounts schema and permissions | Migration merged to `main`; not applied to hosted Supabase |
| Account cards and account health in dashboard | Account reads deployed; hosted table activation/validation pending |
| KPIs and performance snapshot | Illustrative sample data |
| Recent activity | Illustrative sample data |

The merged application loads account cards, health indicators, task account names, and account counts from the workspace-scoped table. Editors can create and edit accounts; only owners/admins can delete. Mutations require a returned database row before local state changes. The application code is deployed, but the hosted Supabase migration remains unapplied and the account workflows are not considered live-validated until the schema is activated and tested. KPI summaries that depend on sample metrics are not live business reporting. Real-time subscriptions, shared account/activity persistence, and import of previous browser-local demo edits are not implemented.

## Next milestone: hosted account-management activation and validation

The database foundation and account-management workflows were merged in PR #15 (`feat/workspace-scoped-accounts`) and deployed with the application:

- Workspace-scoped `accounts` table with name, industry, owner, health, and timestamps.
- RLS: members can read/create/update; owners and admins can delete; viewers are read-only; non-members are isolated.
- Composite workspace/account foreign keys prevent new task and exception references from crossing workspace boundaries.
- Legacy demo references are preserved by adding the foreign keys as `NOT VALID`; new writes are still checked.
- 18 pgTAP assertions cover roles, isolation, cross-workspace references, and delete behavior.

The merged change adds typed account loading, workspace-scoped account creation and editing for editors, and owner/admin-only deletion. The UI handles account-load errors and empty workspaces, and confirms server-returned rows before changing local state. CI and all 54 disposable-local-Supabase assertions passed on the merged change. Next, obtain explicit authorization before applying the migration to hosted Supabase, then validate with separate hosted test identities. Hosted Supabase has not been changed.

## Validation still outstanding

- Test workspace switching and shared task/exception updates using distinct accounts and browser sessions.
- Verify non-members cannot read or modify another workspace's records through direct API requests.
- Verify viewer restrictions and anonymous access denial against the hosted Supabase project.
- Smoke-test the live site on desktop and mobile, including keyboard focus, responsive layouts, and error states.
- Review the browser session-token storage threat model and authentication/recovery flows.

Until these checks are completed, treat OpsFlow as a deployed portfolio MVP, not a production-validated multi-user operations system. Use sample data only; do not enter real customer, confidential, or sensitive business information.

## Technology

- **React + TypeScript** — interface and typed domain models.
- **Vite** — development server and production build.
- **Oxlint** — code linting.
- **Supabase Auth + PostgreSQL + RLS** — authentication and shared task/exception storage.
- **GitHub Actions + GitHub Pages** — CI, database regression testing, deployment, and hosting.

## Local development

Requirements: Node.js 22 or a compatible supported version, and npm.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local` for authenticated workspace functionality. Run the application checks before proposing a change:

```bash
npm run build
npm test
npm run lint
```

For database regression tests, install Docker and the Supabase CLI, then run `supabase start`, `supabase test db`, and `supabase stop --no-backup`. Use only a disposable local/test database.

## Deployment and credential safety

The app is hosted at [matteojose3112-bit.github.io/opsflow](https://matteojose3112-bit.github.io/opsflow/). Vite uses `/opsflow/` as its base path.

Read [docs/shared-storage.md](./docs/shared-storage.md) before configuring Supabase. Only the public project URL and publishable/anon key belong in frontend configuration. **Never put a Supabase service-role key in browser code, `VITE_*` variables, or the repository.** RLS—not secrecy of the public client key—must protect workspace data.

Hosted Supabase changes require separate explicit authorization. CI database tests use a disposable local Supabase stack.

## Business case study

Read the [OpsFlow business case study](docs/CASE_STUDY.md) for the business scenario, workflows, implementation, verification boundaries, and limitations.


## Project history

See [ROADMAP.md](./ROADMAP.md) for implemented scope and upcoming work, and [CHANGELOG.md](./CHANGELOG.md) for release history.


## Documentation maintenance — 2026-12-07

Status boundary: workspace-scoped tasks and operational exceptions, multi-workspace switching, ownership protections, and account-management application code are merged to `main` and deployed. PR #15 is merged; it is not pending review. The account migration has not been applied to hosted Supabase, and hosted multi-identity authorization checks remain outstanding. Do not treat sample KPI/activity data as live reporting. Hosted Supabase has not been changed.


## Maintenance review — 2026-12-20

The latest recorded GitHub Pages deployment completed successfully on 2026-12-13. Workspace-scoped task/exception flows, workspace switching, ownership protections, and account-management application code are present. The account migration has not been applied to hosted Supabase; hosted multi-identity authorization and session-security validation remain outstanding. KPI snapshots and recent activity are still illustrative.


## Maintenance review — 2026-12-21

- Reviewed the React workspace, metrics helpers, session-storage boundary, mutation-response validation, Supabase migrations/RLS tests, and CI workflows.
- The current documented `main` baseline `c498811` has passing CI and GitHub Pages deployment checks. The current repository code includes workspace-scoped tasks, exceptions, ownership protections, and account-management UI/schema work.
- The account migration has not been applied to hosted Supabase. Hosted role/isolation checks with distinct identities and session-security validation remain open; KPI and recent-activity panels still use illustrative sample data.
- No hosted database, production data, or credentials were changed. No code change was made because the remaining risks require hosted authorization/validation rather than a speculative local refactor.


## Workflow automation — implementation merged, hosted activation pending

The automation foundation (PR #29), trusted worker (PR #30), and Automation Center UI are implemented on `main`. Workspace owners/admins can create, edit, pause, enable, and delete rules; workspace members can inspect recent execution history. Rules support task status, exception, and account-health triggers, exact-match conditions, and internal actions to create tasks or exceptions.

The worker uses a private transactional outbox, atomic claims, expiring leases, bounded retries, and idempotent action receipts. External integrations are not enabled.

**Hosted Supabase remains untouched.** Automation migrations have not been applied, the Edge Function is not deployed, and no worker secret or scheduler is configured. No automation is active in production. See [docs/automation.md](./docs/automation.md).


## Workflow automation validation

The automation foundation, trusted worker, and Automation Center are implemented in the repository, but hosted activation is still pending. Follow [the automation validation runbook](./docs/automation-validation.md) to test the complete lifecycle locally and prepare a separate staging project safely. Do not apply hosted migrations or configure a worker secret/scheduler without explicit authorization.


## Final repository status — 2026-12-23

The current main branch has passing CI and GitHub Pages deployment checks. The automation implementation and its local validation documentation are merged. Remaining work is external validation, not another repository feature sprint: activate and test the account/automation migrations only on a separately confirmed staging Supabase project, deploy the worker there, and verify role isolation with synthetic identities. No hosted Supabase migration, Edge Function deployment, worker secret, or scheduler has been configured. Keep real customer data out of the demo until hosted security validation is complete.
