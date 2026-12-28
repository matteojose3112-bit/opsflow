# OpsFlow Roadmap

OpsFlow is a focused operations workspace for task ownership, exception handling, and performance visibility, with a longer-term direction toward safe workflow automation.

**Working method:** Learn → Build → Test → Understand → Improve → Repeat

Progress is marked complete only when the implementation exists. External validation remains open until it has actually been performed. Hosted Supabase changes require separate explicit authorization.

---

## Current milestone — Hosted account setup and multi-identity validation

**Status: Initial hosted workspace/account migrations applied · Owner workspace created · Sign-in and dashboard smoke-tested · Multi-identity validation pending**

- [x] Review existing account/task domain types and sample-data dependencies.
- [x] Define the workspace-scoped accounts table, timestamps, constraints, and indexes.
- [x] Add an additive Supabase migration with RLS enabled from creation.
- [x] Define role-aware read/write/delete policies for owner, admin, member, viewer, and non-member access.
- [x] Add composite foreign keys preventing new cross-workspace task/exception account references.
- [x] Add pgTAP coverage for role permissions, workspace isolation, cross-workspace references, and delete behavior.
- [x] Add typed account loading and account-load error/empty states in the React app.
- [x] Replace sample account cards, account counts, health indicators, and task account lookups with workspace-scoped Supabase data.
- [x] Run build, lint, reliability tests, and disposable local Supabase tests on exact PR head `2b4fc91e`.
- [x] Add workspace-scoped account create/edit workflows for editors and owner/admin-only deletion.
- [x] Verify returned account rows before updating dashboard state.
- [ ] Add audit-friendly activity history for account changes.
- [x] Merge the reviewed account-management implementation to `main` (PR #15).
- [x] Deploy the merged application code through GitHub Pages.
- [x] Apply the initial three workspace/security/account migrations to the confirmed OpsFlow hosted Supabase project.
- [ ] Validate account reads/writes and role boundaries with distinct hosted test identities.
- [x] Create the initial OpsFlow workspace and assign the signed-in account the `owner` role.
- [x] Sign in to the deployed application and confirm the dashboard loads.
- [ ] Validate workspace isolation and role boundaries with separate hosted test identities.

## Completed milestone — Multi-workspace access controls

**Status: Merged to `main` and deployed · Commit `b0912a6`**

- [x] Load all workspaces visible through the signed-in user's memberships and display the user's role.
- [x] Add a workspace selector that reloads tasks and exceptions within the selected workspace.
- [x] Surface workspace-switch failures without silently replacing the active workspace.
- [x] Add two-workspace pgTAP fixtures and cross-workspace read/update denial assertions.
- [x] Add direct database regression checks that viewers cannot update tasks or exceptions.
- [x] Pass CI and disposable local Supabase migration/pgTAP tests on the PR head.
- [x] Merge the reviewed change to `main`.
- [x] Pass post-merge CI, database security workflow, and GitHub Pages deployment.
- [ ] Validate workspace switching with distinct hosted test identities and browser sessions.

## Completed milestone — Workspace ownership security

**Status: Merged to `main` · Hosted validation remains outstanding**

- [x] Separate ownership changes from ordinary workspace and membership CRUD.
- [x] Restrict generic owner-id and membership-identity updates with column-level grants and RLS policies.
- [x] Protect owner membership from generic role changes and deletion.
- [x] Add an owner-only atomic ownership-transfer function.
- [x] Add pgTAP tests for owner/admin/member/viewer/non-member behavior and owner transfer.
- [x] Add a disposable local Supabase GitHub Actions workflow.
- [x] Pass expanded database regression tests in CI.
- [ ] Verify direct API behavior with distinct hosted test identities.
- [ ] Reassess browser session-token storage and validate authentication/recovery flows.

## MVP foundation — Dashboard and shared tasks/exceptions

**Status: Implemented and deployed · External validation outstanding**

- [x] Build the responsive React + TypeScript + Vite dashboard.
- [x] Add task search, status filters, overdue calculations, and dashboard summary calculations.
- [x] Add email/password authentication and workspace membership loading.
- [x] Connect task and exception reads/status updates to workspace-scoped Supabase tables.
- [x] Add RLS policies for workspace membership and role-based access.
- [x] Enforce viewer read-only controls in the interface and database policies.
- [x] Verify returned task/exception mutation rows before updating local UI state.
- [x] Add regression tests for empty, malformed, mismatched, and multi-row mutation responses.
- [x] Configure GitHub Actions CI and GitHub Pages deployment for the `/opsflow/` path.
- [ ] Verify shared updates with two separate accounts and browser sessions.
- [ ] Verify workspace isolation and viewer restrictions with direct hosted API requests.
- [ ] Verify anonymous access is denied in the configured hosted project.
- [ ] Smoke-test desktop/mobile layouts, keyboard focus, loading, empty, and error states.

## Phase 3 — Operational data and insights

**Status: Account-management code merged and deployed · Hosted activation and shared activity history remain**

- [x] Implement workspace-scoped account persistence and account health (merged in PR #15 and deployed; hosted schema activation pending).
- [ ] Move operational activity history into auditable shared records.
- [ ] Add richer task filtering, sorting, and date-based views.
- [ ] Define KPI formulas, data sources, targets, and calculation windows.
- [ ] Replace sample-based KPI reporting only when source data is verified.
- [ ] Add historical operational trends and comparisons.
- [ ] Make operational rules configurable.
- [ ] Improve exception prioritization, assignment, and resolution workflows.
- [ ] Add useful audit history for shared changes.

## Phase 4 — APIs and integrations

**Status: Future direction**

- [ ] Introduce a documented integration layer for external systems.
- [ ] Explore CRM and customer-data integrations.
- [ ] Synchronize selected operational records with idempotent, auditable jobs.
- [ ] Add robust loading, retry, rate-limit, and API error handling.
- [ ] Explore webhook-based events and secure inbound verification.

## Phase 5 — Workflow automation

**Status: Internal automation implementation and lease-ownership hardening merged to `main` · CI, database regression tests, and GitHub Pages deployment passing · Hosted activation and validation pending**

- [x] Define workspace-scoped triggers, exact-match conditions, and allowlisted actions.
- [x] Capture task, exception, and account-health events in a private transactional outbox.
- [x] Add a trusted worker with atomic claims, expiring leases, bounded retries, and idempotent action receipts.
- [x] Fence stale workers with per-claim lease tokens; require the current token for action execution, completion, and failure/retry updates.
- [x] Add pgTAP regression cases for lease rotation and rejection of stale-worker actions/completion/failure.
- [x] Support internal task and exception creation actions with strict validation.
- [x] Add an Automation Center for owner/admin rule management and workspace-member run history.
- [x] Add enable/pause, edit, and delete controls for rules.
- [ ] Apply automation migrations to hosted Supabase after separate explicit authorization.
- [ ] Deploy the Edge Function, configure its server-side secret, and set a trusted invocation schedule.
- [ ] Validate trigger-to-action behavior, workspace isolation, and failure recovery in hosted test workspaces.
- [ ] Add deeper end-to-end coverage for all trigger types and worker failure scenarios.
- [ ] Consider external integrations only after the internal automation lifecycle is validated.

**Longer-term expansion (outside the current internal automation release)**

- [ ] Add richer multi-condition rule builders and additional event types.
- [ ] Add scheduled triggers and operational alert/escalation actions after reliability review.
- [ ] Explore external workflow integrations only after hosted staging validation.

## Phase 6 — Business intelligence

**Status: Future direction**

- [ ] Build historical KPI reporting and trend analysis from verified records.
- [ ] Add richer visualizations and operational reports.
- [ ] Explore Power BI and executive reporting.
- [ ] Connect reports only to verified, shared operational data.

---

## Product direction

OpsFlow should move progressively from **showing what is happening** to identifying **what needs attention, who owns the next step, and what can safely be improved or automated**.

The current release is a deployed portfolio MVP. Future development should be driven by verified operational needs rather than adding complexity for its own sake.

## Guiding principle

> **Start with the data. Turn it into information. Turn information into action.**

Build in small steps, verify each milestone, and introduce complexity only when it solves a real operational problem.

---

Review date: 2026-12-23


## Maintenance review — 2026-12-07

PR #15 account management is merged and the application code is deployed. Its local migration/pgTAP and CI results do not authorize or imply a hosted Supabase migration. The account schema still requires separate hosted-database authorization and application. Live multi-identity authorization and session-security validation remain open.


## Maintenance follow-up — 2026-12-20

- [x] Confirm account-management application code is merged and deployed; retain the separate hosted-database boundary.
- [ ] Obtain explicit authorization before applying the account migration to hosted Supabase.
- [ ] Validate workspace isolation, role permissions, and account CRUD with distinct hosted test identities after authorized schema activation.
- [ ] Keep KPI/activity sample data clearly labeled until backed by verified shared records.


## Maintenance follow-up — 2026-12-20 (documentation alignment)

- [x] Refresh the shared-storage guide to describe multi-workspace access, ownership protections, account RLS, and current data boundaries.
- [x] Separate repository/local CI validation from hosted Supabase activation and authorization.
- [x] Document the hosted role-validation checklist and browser-local session-token trade-off.
- [ ] Keep hosted schema activation and multi-identity validation blocked until separately authorized and completed.


## Maintenance review — 2026-12-21

- Reviewed the React workspace, metrics helpers, session-storage boundary, mutation-response validation, Supabase migrations/RLS tests, and CI workflows.
- The current documented `main` baseline `c498811` has passing CI and GitHub Pages deployment checks. The current repository code includes workspace-scoped tasks, exceptions, ownership protections, and account-management UI/schema work.
- The account migration has not been applied to hosted Supabase. Hosted role/isolation checks with distinct identities and session-security validation remain open; KPI and recent-activity panels still use illustrative sample data.
- No hosted database, production data, or credentials were changed. No code change was made because the remaining risks require hosted authorization/validation rather than a speculative local refactor.



## Automation implementation review — 2026-12-23

**Status: Repository implementation complete for the current internal automation scope · Hosted activation remains intentionally blocked**

- [x] Merge the workspace-scoped automation rules, private event outbox, execution ledger, and database triggers (PR #29).
- [x] Merge the trusted Edge Function worker with atomic claims, leases, bounded retries, validation, and idempotent internal actions (PR #30).
- [x] Merge the Automation Center UI for owner/admin rule management and workspace run history (PR #31).
- [x] Verify post-merge CI and GitHub Pages deployment for the Automation Center.
- [x] Merge the local-first validation runbook and hosted-staging safety gate (PR #32).
- [x] Pass post-merge build, reliability tests, lint, and Deno type-check on commit `c3924758`.
- [ ] Confirm a separate staging Supabase project and its project reference.
- [ ] Obtain explicit authorization before applying reviewed migrations to hosted staging.
- [ ] Deploy the worker and configure a staging-only secret after staging authorization.
- [ ] Complete manual end-to-end validation with synthetic identities and records.
- [ ] Consider scheduling only after manual staging validation passes.

No hosted Supabase schema, Edge Function, secret, scheduler, production data, or credentials were changed. The internal automation implementation is not active in a hosted environment.


## Maintenance review — 2026-12-23 (automation reliability)

- [x] Verified the latest pre-hardening main CI and GitHub Pages deployment.
- [x] Fixed stale-worker lease ownership with per-claim tokens and row locking during action execution.
- [x] Prevented rule edits from silently discarding additional existing actions in the Automation Center.
- [x] Updated the automation architecture, validation runbook, and changelog.
- [x] Complete the disposable local Supabase pgTAP regression run after the lease-fencing test correction (14 assertions passed in CI run `51432224435`).
- [ ] Keep the separate staging-project confirmation, explicit hosted migration authorization, worker deployment, secret setup, and manual staging validation as gated tasks.

No hosted Supabase schema, Edge Function, secret, scheduler, production data, or credentials were changed.


## Maintenance review — 2026-12-27 (session refresh reliability)

- [x] Coalesce concurrent in-tab Supabase refresh requests that share a rotating refresh token.
- [x] Prevent a delayed refresh from restoring locally persisted session state after sign-out.
- [x] Add regression coverage for concurrent refreshes, active sessions, and retry after failure.
- [ ] Keep cross-tab refresh coordination and the browser localStorage token threat model as separate security-review items.

No hosted Supabase project, schema, user data, or credentials were accessed or changed.


## Hosted setup review — 2026-12-27

- [x] Apply `202610180001_shared_workspace.sql` to the confirmed OpsFlow hosted project.
- [x] Apply `202611170001_secure_workspace_ownership.sql` to the confirmed OpsFlow hosted project.
- [x] Apply `202611250001_workspace_accounts.sql` to the confirmed OpsFlow hosted project.
- [x] Create the initial `OpsFlow Workspace` and add the signed-in user as its `owner`.
- [x] Confirm successful sign-in and dashboard loading in the deployed GitHub Pages application.
- [ ] Validate account CRUD and role permissions with separate hosted test identities.
- [ ] Validate cross-workspace isolation, viewer restrictions, and anonymous access denial against the hosted project.
- [ ] Complete the browser session-token security review and broader authentication/recovery checks.
- [ ] Capture and commit portfolio screenshots under `docs/screenshots/`.

The automation migrations remain unapplied to the hosted project. The Edge Function worker, worker secret, and scheduler remain undeployed/unconfigured. KPI and recent-activity sample data must not be presented as live reporting.


## Maintenance review — 2026-12-28 (documentation and hosted-state alignment)

- [x] Reconcile the shared-storage guide with the confirmed 2026-12-27 hosted setup: the first three workspace, ownership-security, and account migrations are applied; the initial owner workspace exists and sign-in/dashboard loading were smoke-tested.
- [x] Update the migration inventory to show all three automation migrations merged to `main` but not applied to hosted Supabase.
- [x] Document the implemented trusted worker and Automation Center without implying hosted activation.
- [x] Preserve the outstanding hosted role/isolation, account CRUD, and session-security validation gates.
- [ ] Complete disposable local end-to-end automation validation before considering a separately authorized staging pilot.

No hosted Supabase schema, Edge Function, secret, scheduler, production data, or credentials were changed.
