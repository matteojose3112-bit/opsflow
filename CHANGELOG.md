# Changelog

## 2026-12-28 — Automation worker input and error hardening

### Reliability and security
- Reject malformed, non-object, unknown-field, and out-of-range worker request bodies instead of silently falling back to a default batch.
- Redact database/provider error details from workspace-visible execution history and HTTP responses; retain only safe error categories and restricted server-side error names.
- Add Deno regression tests for worker request parsing, error redaction, exact-match conditions, and allowlisted action validation.
- Add the automation helper test suite to CI before Edge Function type-checking.

---

## 2026-12-28 — Shared-storage and automation status alignment

### Documentation
- Reconciled the shared-storage guide with the confirmed hosted setup: the initial workspace, ownership-security, and account migrations are applied; hosted multi-identity authorization and account CRUD validation remain open.
- Updated the migration inventory to reflect that the automation foundation, worker, and lease-ownership migrations are merged to `main`, but remain unapplied to hosted Supabase.
- Documented the implemented Automation Center and trusted worker while preserving the deployment boundary: no hosted worker, secret, or scheduler is active.
- Clarified that hosted automation staging work requires a separate confirmed staging project and explicit authorization.

### Validation boundary
- No application code, hosted Supabase schema, Edge Function, secret, scheduler, or production data was changed.
- Existing CI and GitHub Pages deployment checks passed on the preceding main commit; this documentation-only update requires its own workflow run.

---

## 2026-12-27 — Hosted workspace setup and documentation refresh

### Added / configured
- Applied the initial three workspace, ownership-security, and workspace-account migrations to the confirmed OpsFlow hosted Supabase project.
- Created the initial `OpsFlow Workspace` and assigned the signed-in account the `owner` role in `workspace_members`.
- Confirmed that the deployed GitHub Pages application accepts sign-in and loads the dashboard after workspace assignment.

### Documentation
- Replaced outdated README statements that said the initial account schema and workspace setup were still unapplied.
- Updated the roadmap to distinguish completed hosted setup from remaining multi-identity authorization and security validation.
- Documented that KPI and recent-activity panels remain illustrative sample data.

### Remaining boundaries
- The three applied migrations do not include the automation migrations.
- Automation migrations remain unapplied to hosted Supabase; the Edge Function worker, worker secret, and scheduler are not deployed/configured.
- Multi-user workspace isolation, role-boundary, account CRUD, and session-security checks remain outstanding.
- No real customer or sensitive business data should be entered into the portfolio demo.

---

## 2026-12-27 — Supabase session refresh coordination

### Reliability
- Coalesce concurrent in-tab refresh attempts that use the same rotating Supabase refresh token.
- Persist refreshed credentials only while the initiating session remains active, avoiding local session restoration after sign-out.
- Add regression tests for concurrent requests, non-expiring sessions, and retry after a transient refresh failure.
- This safeguard is scoped to one browser tab; cross-tab coordination and the localStorage token threat model remain separate concerns.


## 2026-12-23 — Internal workflow automation (merged to main)

### Added
- Merged workspace-scoped automation rules, a private transactional event outbox, and execution history for task status, exception, and account-health events (PR #29).
- Merged the authenticated Supabase Edge Function worker with atomic claims, expiring leases, per-claim lease-token fencing, stale-worker rejection, bounded retries, and idempotent internal actions to create tasks or exceptions (PR #30).
- Merged the Automation Center for owner/admin rule management and workspace-member run history (PR #31).
- Merged the local-first validation runbook, including security, idempotency, recovery, and hosted-staging gates (PR #32).
- Added pgTAP coverage for worker lease rotation and stale-worker rejection; the database workflow passed 84 assertions on the tested lease-hardening commit.

### Status and validation boundary
- Current main CI and GitHub Pages deployment checks pass.
- The automation migrations have not been applied to hosted Supabase. The Edge Function is not deployed to a hosted project; no worker secret or scheduler is configured.
- No hosted database, production data, or credentials were changed. The internal automation implementation is repository-complete for its current scope, but it is not active in production.


## Automation lease ownership hardening — 2026-12-23

- Added a unique lease token to each claimed automation event and rotate it whenever an expired event is reclaimed.
- Require the current token for action execution, event completion, and failure/retry updates; stale workers can no longer mutate a reclaimed event.
- Lock the event row while validating the token and committing an action, preventing a concurrent reclaim during the action transaction.
- Added pgTAP coverage for lease rotation and rejection of stale-worker actions.
- Added migration `202612230003_automation_lease_ownership.sql` and updated the local/staging validation runbook.
- Repository-only change: no hosted Supabase migration or deployment was performed.


## Documentation maintenance — 2026-12-07

- Corrected the release boundary: PR #15 account schema and CRUD workflows are merged to `main`, and the application code is deployed.
- Clarified that the account migration has not been applied to hosted Supabase; CI and disposable local Supabase tests do not modify or validate the hosted database.
- Hosted migration still requires separate explicit authorization. Hosted validation with distinct test identities remains open.

Notable OpsFlow changes. Completed implementation and pending validation are recorded separately.

---

## [Unreleased] — Workspace-scoped account management

### Added
- Added an additive `accounts` table keyed by workspace and account ID, with industry, owner, health, and timestamps.
- Added workspace-scoped RLS policies: members can read/create/update accounts; owners/admins can delete; viewers are read-only; non-members cannot access records.
- Added composite workspace/account foreign keys for tasks and operational exceptions to prevent new cross-workspace references.
- Preserved existing demo references with `NOT VALID` constraints while enforcing new writes.
- Added 18 pgTAP assertions covering account access by role, workspace isolation, cross-workspace references, and account deletion behavior.
- Added typed account loading on workspace initialization and switching, with a visible account-data error state that does not prevent tasks and exceptions from loading.
- Added account creation and editing for workspace editors, plus owner/admin-only deletion, enforced by both UI role checks and database RLS.
- Confirmed returned database rows before reflecting account create/update/delete operations in local dashboard state.
- Replaced sample account cards, account counts, health indicators, and task account-name lookups with workspace-scoped account records.

### Validation
- CI passed on exact PR head `2b4fc91e` (TypeScript/production build, reliability tests, and Oxlint).
- Disposable local Supabase migration and pgTAP workflow passed on the same exact PR head `2b4fc91e`: 18 account assertions and 54 total database assertions including the existing workspace-ownership suite.
- The account-management application code is deployed to GitHub Pages. The account migration has not been applied to hosted Supabase, so account workflows require hosted schema activation before they can be live-validated.
- PR #15 is merged. No hosted Supabase schema or data has been changed; hosted migration and multi-identity validation remain pending.

---

## [0.5.0] — Multi-workspace access controls — 2026-11-25

### Added
- Added a workspace selector populated from the signed-in user's accessible memberships, displaying the user's role for each workspace.
- Added workspace-scoped task and operational-exception reloads when switching workspaces.
- Added visible workspace-switch error handling that preserves the previously active workspace when loading fails.
- Expanded disposable local Supabase pgTAP coverage to 36 assertions, including two-workspace isolation, cross-workspace read/update denial, multi-workspace membership visibility, and viewer write denial.

### Validation
- CI passed on the reviewed PR commit.
- Disposable local Supabase migration and pgTAP workflow passed on the reviewed PR commit.
- Post-merge CI and database security workflow passed on merge commit `b0912a6`.
- GitHub Pages deployment completed successfully on merge commit `b0912a6`.
- Hosted Supabase was not modified. Live validation with separate hosted test identities remains outstanding.

---

## [0.4.0] — Workspace ownership security hardening

### Added
- Added an additive migration to restrict generic workspace ownership changes and membership identity mutations.
- Added an owner-only atomic ownership-transfer function that requires an existing workspace member and demotes the former owner to admin.
- Added pgTAP regression coverage for protected owner membership, ordinary member removal, ownership transfer, viewer restrictions, and non-member isolation.
- Added a disposable local Supabase configuration and dedicated GitHub Actions database-test workflow.

### Validation
- CI and disposable local Supabase migration/pgTAP tests passed before merge.
- Changes merged to `main`; hosted Supabase behavior remains unverified and no hosted database was changed.

---

## [0.3.0] — MVP closeout and shared task/exception integration

### Added
- Added email/password authentication and session refresh.
- Added workspace membership loading and role-aware interface controls.
- Added Supabase-backed, workspace-scoped task and operational-exception reads and status updates.
- Added PostgreSQL schema and RLS policies for workspaces, members, tasks, and exceptions.
- Added GitHub Actions CI and GitHub Pages deployment.

### Improved
- Task and exception status updates now verify the returned record ID and persisted status before updating dashboard state.
- Added regression tests for empty, malformed, mismatched, and multi-row mutation responses.
- Improved responsive styling, reduced-motion handling, touch-device behavior, and deployment path configuration.

### Data boundaries
- Account health, KPIs, and recent activity remain illustrative sample data.
- The app is a deployed portfolio MVP, not a production-validated multi-user operations system.

---

## [0.2.0] — Functional dashboard milestone

### Added
- Added typed domain models for accounts, tasks, activities, KPIs, and operational exceptions.
- Added linked sample records and business calculations for task status, overdue work, KPI targets, and dashboard summaries.
- Replaced the Vite starter interface with a responsive operations dashboard.
- Added summary metrics, task search and status filters, account health, recent activity, KPI performance, and severity-ranked exceptions.
- Added browser-local persistence for task and exception status changes, including a reset action for the sample workspace.
- Added Supabase/PostgreSQL storage for workspace-scoped tasks and operational exceptions, with workspace membership and row-level security.
- Added email/password sign-up, sign-in, sign-out, and authenticated workspace loading.
- Added GitHub Actions build configuration for the public Supabase URL and publishable key.
- Added Aster-inspired cursor and magnetic interactions.

### Validation
- Dashboard deployed to GitHub Pages.
- Cross-user shared updates, workspace isolation, and live security validation remain separate verification tasks.

---

## [0.1.0] — Application foundation

### Completed
- Created the OpsFlow GitHub repository.
- Scaffolded the React + TypeScript + Vite application.
- Installed dependencies and confirmed the initial application preview worked.
- Added the initial project roadmap and changelog.
- Selected Oxlint during setup.
- Committed and pushed the foundation to the `main` branch.

### Project direction
OpsFlow is a practical learning project focused on business operations, structured data, KPI reporting, task visibility, and exception handling.

**Learn → Build → Test → Understand → Improve → Repeat**

## 2026-12-20 — Maintenance and release-boundary review

- Reconfirmed the latest recorded GitHub Pages deployment completed successfully on 2026-12-13.
- Reaffirmed that merged account-management code does not mean the hosted Supabase migration has been applied; hosted validation remains pending and requires separate explicit authorization.
- No hosted database or production data was changed during this review.


## 2026-12-20 — Shared-storage documentation alignment

- Updated `docs/shared-storage.md` to match the current multi-workspace, ownership-hardening, and account-management implementation.
- Documented the migration sequence, role permissions, local-only database CI boundary, and hosted validation checklist.
- Clarified that account schema activation on hosted Supabase still requires separate explicit authorization.
- Documented the browser `localStorage` session-token trade-off and reiterated that KPI/activity panels remain illustrative.
- Documentation-only maintenance; no application code, hosted database, or production data was changed.


## Maintenance review — 2026-12-21

- Reviewed the React workspace, metrics helpers, session-storage boundary, mutation-response validation, Supabase migrations/RLS tests, and CI workflows.
- The current documented `main` baseline `c498811` has passing CI and GitHub Pages deployment checks. The current repository code includes workspace-scoped tasks, exceptions, ownership protections, and account-management UI/schema work.
- The account migration has not been applied to hosted Supabase. Hosted role/isolation checks with distinct identities and session-security validation remain open; KPI and recent-activity panels still use illustrative sample data.
- No hosted database, production data, or credentials were changed. No code change was made because the remaining risks require hosted authorization/validation rather than a speculative local refactor.


## 2026-12-23 — Automation validation documentation

- Added a step-by-step local validation procedure for the automation migrations, Edge Function, Automation Center, and trigger-to-action lifecycle.
- Added rejection, role-isolation, idempotency, retry, and loop-prevention checks.
- Documented a separate hosted-staging gate and explicit authorization boundary; no hosted Supabase project, database, secrets, scheduler, or production data was changed.
