# OpsFlow Roadmap

OpsFlow is a focused operations workspace for task ownership, exception handling, and performance visibility, with a longer-term direction toward safe workflow automation.

**Working method:** Learn → Build → Test → Understand → Improve → Repeat

Progress is marked complete only when the implementation exists. External validation remains open until it has actually been performed. Hosted Supabase changes require separate explicit authorization.

---

## Current milestone — Hosted account-management activation and validation

**Status: Schema, RLS, account reads, and CRUD controls merged to `main` and deployed · CI and 54 database assertions passed · Hosted Supabase migration and validation pending**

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
- [ ] Obtain separate explicit approval before applying the account migration to hosted Supabase.
- [ ] Validate account reads/writes and role boundaries with distinct hosted test identities.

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

**Status: Rule foundation, trusted worker, and Automation Center UI implemented and merged · Hosted activation pending**

- [x] Define workspace-scoped triggers, exact-match conditions, and allowlisted actions.
- [x] Capture task, exception, and account-health events in a private transactional outbox.
- [x] Add a trusted worker with atomic claims, expiring leases, bounded retries, and idempotent action receipts.
- [x] Support internal task and exception creation actions with strict validation.
- [x] Add an Automation Center for owner/admin rule management and workspace-member run history.
- [x] Add enable/pause, edit, and delete controls for rules.
- [ ] Apply automation migrations to hosted Supabase after separate explicit authorization.
- [ ] Deploy the Edge Function, configure its server-side secret, and set a trusted invocation schedule.
- [ ] Validate trigger-to-action behavior, workspace isolation, and failure recovery in hosted test workspaces.
- [ ] Add deeper end-to-end coverage for all trigger types and worker failure scenarios.
- [ ] Consider external integrations only after the internal automation lifecycle is validated.

**Status: Future direction**

- [ ] Define explicit triggers, conditions, and actions.
- [ ] Automate repetitive operational follow-ups.
- [ ] Add exception alerts and escalation rules.
- [ ] Explore Power Automate and Python-based automation.
- [ ] Add safeguards, auditability, idempotency, and human review where appropriate.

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

Review date: 2026-12-07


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


## Phase 5 — Workflow automation

**Status: Database foundation merged to `main` · Trusted worker implementation under review · Hosted migration not applied**

- [x] Define workspace-scoped automation rules with typed trigger categories, JSON conditions, and bounded action arrays.
- [x] Add a private transactional event outbox populated by database triggers for task status, exception, and account-health changes.
- [x] Add workspace-scoped execution-history records and role-restricted policies.
- [x] Pass the automation foundation migration and pgTAP tests in GitHub Actions; merge PR #29 to `main`.
- [x] Implement an authenticated Supabase Edge Function for trusted event processing.
- [x] Add atomic event claiming with `FOR UPDATE SKIP LOCKED`, expiring leases, stale-lease recovery, and bounded retries.
- [x] Add strict allowlisted condition and action validation.
- [x] Add transactional idempotency receipts for follow-up task and operational exception creation.
- [ ] Pass CI, Deno type-checking, and disposable local Supabase worker regression tests on the new worker PR.
- [ ] Merge the reviewed worker implementation to `main`.
- [ ] Configure a trusted scheduler and server-side worker secret after hosted deployment is separately authorized.
- [ ] Add an automation center UI for rule management and run history.
- [ ] Add end-to-end tests for exception/account triggers, retry recovery, and worker failure scenarios.
- [ ] Obtain separate authorization before applying automation migrations to hosted Supabase.
- [ ] Validate workspace isolation and execution permissions against hosted test identities.

The worker is not active merely because its code is merged. It requires the supporting migration, Edge Function deployment, a server-side secret, and a deliberate invocation schedule. Browser clients never receive the service-role key.
