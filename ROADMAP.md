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
- [x] Add append-only workspace-scoped account audit history for create/update/delete, with changed-field snapshots, actor identity, read-only member access, and dashboard display.
- [x] Verify database-level immutability by denying authenticated direct INSERT, UPDATE, and DELETE privileges on audit records; cover all three grants with pgTAP assertions.
- [ ] Apply the account activity migration to a confirmed staging environment after separate authorization.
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

**Status: Account-management code deployed and hosted schema applied · Hosted role/CRUD validation and shared activity history remain**

- [x] Implement workspace-scoped account persistence and account health (merged in PR #15, deployed, and hosted schema applied; separate-identity CRUD and role validation remain open).
- [x] Add append-only, workspace-scoped account change history with actor attribution, changed-field snapshots, read-only member access, and direct-write denial (account history only; task/exception activity history remains future work).
- [x] Add task due-date filters for overdue, due today, and the next seven calendar days; compose them with existing status and search filters.
- [ ] Add richer task sorting and additional date-based views.
- [x] Define current-state operational metric formulas from workspace tasks, exceptions, and account health.
- [x] Replace illustrative sample KPIs with live workspace calculations and explicit denominators; suppress the account indicator when account loading fails.
- [ ] Configure business-specific KPI targets and reporting windows only after owners define them.
- [ ] Add historical operational trends and comparisons.
- [ ] Make operational rules configurable.
- [x] Add exception queue filters for status, severity, and text search; sort by severity then oldest creation date.
- [x] Show exception age and available due dates alongside inline status updates.
- [x] Persist editable exception ownership and resolution notes with actor/time metadata and workspace-scoped write authorization.
- [ ] Add useful audit history for shared changes.

## Phase 4 — APIs and integrations

**Status: Future direction**

- [ ] Introduce a documented integration layer for external systems.
- [ ] Explore CRM and customer-data integrations.
- [ ] Synchronize selected operational records with idempotent, auditable jobs.
- [ ] Add robust loading, retry, rate-limit, and API error handling.
- [ ] Explore webhook-based events and secure inbound verification.

## Phase 5 — Workflow automation

**Status: Internal automation implementation and lease-ownership hardening merged to `main` · Exception-loop guard added · Hosted activation and end-to-end validation pending**

- [x] Define workspace-scoped triggers, exact-match conditions, and allowlisted actions.
- [x] Capture task, exception, and account-health events in a private transactional outbox.
- [x] Add a trusted worker with atomic claims, expiring leases, bounded retries, and idempotent action receipts.
- [x] Fence stale workers with per-claim lease tokens; require the current token for action execution, completion, and failure/retry updates.
- [x] Add pgTAP regression cases for lease rotation and rejection of stale-worker actions/completion/failure.
- [x] Support internal task and exception creation actions with strict validation.
- [x] Prevent automation-created exceptions from recursively enqueueing exception events; add a dedicated pgTAP regression test.
- [x] Add an Automation Center for owner/admin rule management and workspace-member run history.
- [x] Add enable/pause, edit, and delete controls for rules.
- [ ] Apply automation migrations to hosted Supabase after separate explicit authorization.
- [ ] Deploy the Edge Function, configure its server-side secret, and set a trusted invocation schedule.
- [ ] Validate trigger-to-action behavior, workspace isolation, and failure recovery in hosted test workspaces.
- [x] Add a disposable CI HTTP integration for the task-status trigger → outbox → Edge Function worker → idempotent task action → execution history, including authentication/input rejection and safe repeat invocation.
- [x] Add pgTAP regression coverage for exception creation/status changes and account-health changes, including payloads, unchanged-value suppression, and private outbox read denial.
- [x] Add a disposable worker HTTP failure/retry integration that verifies safe failed-run history, bounded rescheduling, repeat-attempt counting, and no domain write for an unsupported action.
- [x] Extend disposable worker end-to-end coverage to exception-created, exception-status, and account-health events, including their internal actions and the exception-loop guard.
- [ ] Consider external integrations only after the internal automation lifecycle is validated.

**Longer-term expansion (outside the current internal automation release)**

- [ ] Add richer multi-condition rule builders and additional event types.
- [ ] Add scheduled triggers and operational alert/escalation actions after reliability review.
- [ ] Explore external workflow integrations only after hosted staging validation.

---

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

Review date: 2026-12-28

## Maintenance review — 2026-12-28 (task due-date filtering)

- [x] Add composable task due-date filters for overdue, due today, and the next seven calendar days.
- [x] Exclude completed tasks from active due-date views while preserving the unfiltered all-tasks view.
- [x] Add regression tests for overdue, today, seven-day boundary, and all-task behavior.
- [ ] Confirm the latest CI and GitHub Pages runs pass before treating this increment as validated.

## Maintenance review — 2026-12-28 (account audit immutability)

- [x] Add pgTAP assertions proving authenticated users cannot directly insert, update, or delete account audit rows.
- [x] Pass the complete disposable Supabase migration/pgTAP workflow on commit `e4798d5`.
- [x] Pass the disposable Edge Function lifecycle integration, including all supported event types, idempotency, safe failure handling, and bounded retries.
- [x] Pass build, lint, TypeScript, reliability unit tests, Edge Function type-check, and GitHub Pages build/deployment.
- [ ] Apply the account audit migration to a confirmed staging environment after separate authorization.

## Maintenance review — 2026-12-28 (automation exception-loop guard)

- [x] Review the event-trigger/action boundary and identify recursive exception-created event behavior.
- [x] Add an additive migration that suppresses exception outbox emission only while a trusted automation action transaction is creating the exception.
- [x] Add pgTAP coverage proving automation-created exceptions do not enqueue a second `exception.created` event.
- [x] Update automation architecture, validation runbook, and changelog to reflect the guard and new migration.
- [ ] Run the complete disposable local Supabase migration/pgTAP suite and verify the trigger-to-action lifecycle.
- [ ] Keep hosted migration application, worker deployment, secret setup, and scheduling blocked pending a confirmed staging project and separate authorization.

No hosted Supabase schema, Edge Function, secret, scheduler, production data, or credentials were changed.


## Maintenance review — 2026-12-28 (workspace operational metrics)

- [x] Replace sample KPI cards with current workspace-derived task completion, overdue task, unresolved exception, and account-health indicators.
- [x] Document calculation boundaries in the UI; no historical trends, targets, or sample values are presented as live results.
- [x] Handle empty task collections without fabricating a completion percentage and account-load failures without showing a false zero.
- [x] Add regression coverage for formulas, denominators, critical exceptions, account risk, and empty workspaces.
- [ ] Confirm CI and Pages deployment for this increment.
- [ ] Define business-owned KPI targets and historical reporting windows before introducing target attainment or trend claims.


## Maintenance review — 2026-12-28 (exception queue)

- [x] Replace the three-item attention preview with a full exception management queue.
- [x] Add status, severity, and text filters with a clear-filters action.
- [x] Sort critical/high/medium/low exceptions, oldest first within each severity.
- [x] Show age from the recorded creation timestamp and any stored due date.
- [x] Preserve existing role-based status editing; viewers remain read-only.
- [ ] Validate CI and Pages deployment for this increment.
- [x] Add persistent exception owner editing and resolution notes with database-enforced resolver/time metadata; validate the new migration and role tests in disposable CI.


## Maintenance review — 2026-12-28 (persistent exception ownership and resolution)

- [x] Persist exception owner/assignee labels through the existing workspace-scoped owner field.
- [x] Add resolution notes, authenticated resolver attribution, and resolution timestamps.
- [x] Require a non-empty note when resolving and clear active resolution metadata when reopening.
- [x] Add pgTAP coverage for persistence, resolver attribution, viewer write denial, non-member isolation, reopening, and missing-note rejection.
- [x] Pass the disposable Supabase migration/pgTAP suite (run `52404146409`).
- [x] Pass TypeScript/build, reliability tests, Oxlint, and Edge Function type-check (CI run `52404275302`).
- [x] Build and deploy the updated site to GitHub Pages (run `52404275182`).
- [ ] Keep migration application to hosted Supabase separate and unauthorized by this repository change.


## Maintenance review — 2026-12-28 (unified operational activity)

- [x] Add an append-only workspace-scoped activity ledger for task, exception, and account create/update/delete events.
- [x] Capture actor attribution and changed-field snapshots; suppress no-op updates.
- [x] Restrict timeline reads to workspace members and deny direct audit writes.
- [x] Replace the account-only dashboard history with a unified chronological operational timeline.
- [x] Pass disposable Supabase migration/pgTAP tests and automation worker integration (runs `52404738532` and `52404738557`).
- [x] Pass application build, reliability tests, lint, and Edge Function type-check (`52404935887`).
- [x] Deploy the unified activity timeline to GitHub Pages (`52404936039`).
- [ ] Keep the migration unapplied to hosted Supabase pending a separate staging decision.


## Maintenance review — 2026-12-28 (operational reporting)

- [x] Add rolling 30-day activity totals compared with the previous 30-day period.
- [x] Break down recorded changes by tasks, exceptions, accounts, and create/update/delete actions.
- [x] Add a four-week activity visualization using real audit events only.
- [x] Keep the dashboard explicit when there is no prior-period baseline or no recorded history.
- [x] Validate rolling-period calculations, no-baseline behavior, production build, lint, and reliability tests.
- [x] Deploy operational reporting to GitHub Pages (workflow run `52405580177`).
