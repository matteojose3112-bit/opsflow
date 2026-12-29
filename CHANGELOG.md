## 2026-12-29 — Dependency maintenance and latest verification

- Merged PR #34 upgrading `supabase/setup-cli` after build, migration, and pgTAP checks passed.
- Merged PR #35 updating Vite, the React plugin, and Oxlint after build/lint and disposable worker lifecycle checks passed.
- Main commit `98d3303f9252bfb98ac03082f81b69ad7e031a14` passed CI [#397](https://github.com/matteojose3112-bit/opsflow/actions/runs/52523958133) and Pages deployment [#288](https://github.com/matteojose3112-bit/opsflow/actions/runs/52523958248).
- TypeScript 7 update PR #36 remains open for additional regression verification.
- Manual QA, hosted multi-identity authorization, and hosted automation activation remain open. No hosted schema, worker, secrets, scheduler, or production data were changed.

## 2026-12-29 — Latest CI and deployment verification

- Verified current `main` commit `ccfa4a376a583b01bbe63651290692ddfdbb4461`: CI [run #392](https://github.com/matteojose3112-bit/opsflow/actions/runs/52522506491) passed and Pages deployment [run #283](https://github.com/matteojose3112-bit/opsflow/actions/runs/52522506527) succeeded.
- Added and linked `docs/MANUAL_QA.md`; manual browser/accessibility, hosted role/isolation, and staging automation checks remain outstanding.
- No hosted schema, Edge Function, secrets, scheduler, or production data were changed.

## 2026-12-29 — Manual QA preparation and accessibility verification

- Added `docs/MANUAL_QA.md` covering browser behavior, authentication, role boundaries, tenant isolation, task/exception/account workflows, local automation validation, keyboard/accessibility, and hosted-staging safety gates.
- Recorded CI run #388 and GitHub Pages deployment #279 as successful on main commit `3c3989624dd87c310eb3990ace3147353a8676a6`.
- Recorded the current keyboard skip link, visible focus states, semantic active navigation, and reduced-motion support.
- Manual QA and hosted multi-identity/automation activation remain outstanding; no hosted schema, worker, secrets, scheduler, or production data were changed.

## 2026-12-28 — Accessibility and motion preferences

- Added a keyboard-accessible skip link to the main workspace content.
- Added explicit visible focus styling for buttons, links, form fields, selects, textareas, and the main content target.
- Exposed the active workspace navigation item with an accessible current-page state.
- Made section navigation respect the operating system's reduced-motion preference.
- Added reduced-motion CSS safeguards for animations, transitions, and scrolling.
- No hosted Supabase schema, worker, secrets, scheduler, or production data were changed.

## 2026-12-28 — Portfolio documentation and release-status reconciliation

- Reconciled the roadmap with the delivered task, exception, account, activity, reporting, and automation capabilities.
- Separated implemented repository features from hosted Supabase activation and multi-identity validation requirements.
- Corrected the case study to describe the current activity/reporting implementation and its migration prerequisites without claiming hosted functionality that is not active.
- Expanded the shared-storage guide with the unified operational activity migration and the reporting data boundary.
- Documentation-only update. No hosted Supabase schema, Edge Function, secrets, scheduler, or production data were changed.

## 2026-12-28 — Operational reporting

- Added a reporting panel with rolling 30-day activity versus the preceding 30 days.
- Added weekly activity bars and breakdowns by task, exception, account, and change action.
- Reporting uses append-only audit events only; invalid timestamps are ignored and no sample data or fabricated trends are used.
- Increased the activity query lookback to 60 days (up to 500 events) and kept the visible timeline concise.
- Historical reporting begins when the operational activity migration is enabled.
- Validation passed: CI run `52405580211`; GitHub Pages deployment run `52405580177`.

## 2026-12-28 — Unified operational activity timeline

- Added an append-only workspace audit ledger for task, exception, and account creation, meaningful updates, and deletion snapshots.
- Recorded authenticated actor IDs and field-level old/new values; no-op updates do not create timeline noise.
- Workspace members can read the feed; authenticated users cannot directly insert, modify, or delete audit records.
- Replaced the account-only dashboard history with a combined chronological operational activity timeline and refresh it after task, exception, and account mutations.
- Added disposable pgTAP coverage for all three entity types, actor attribution, no-op suppression, workspace isolation, and immutability.
- Passed disposable Supabase migration/pgTAP tests, automation worker integration, application CI, and GitHub Pages deployment (runs `52404738532`, `52404738557`, `52404935887`, and `52404936039`).
- Migration is repository/CI-only and has not been applied to hosted Supabase.

## 2026-12-28 — Persistent exception ownership and resolution notes

- Added a workspace-scoped migration for exception resolution notes and resolved-at / resolved-by metadata.
- Added a database trigger that requires a non-empty resolution note when resolving an exception, records the authenticated resolver and timestamp, and clears stale resolution metadata when reopened.
- Kept assignment in the existing persisted owner field and added an edit action for workspace editors; viewers remain read-only.
- Added database regression coverage for owner updates, resolution metadata, reopening, and viewer authorization.
- Passed the disposable Supabase migration/pgTAP suite, application CI, and GitHub Pages deployment (runs `52404146409`, `52404275302`, and `52404275182`).
- Migration is repository/CI-only and has not been applied to hosted Supabase.

## 2026-12-28 — Exception management queue

- Replaced the limited three-item exception preview with a full workspace exception queue.
- Added status, severity, and text-search filters, plus a clear-filters action.
- Prioritized critical and high-severity items first, with oldest records first within each severity.
- Displayed exception age from its recorded creation timestamp and surfaced due dates when present.
- Preserved existing status updates and viewer read-only behavior. Persistent assignment and resolution notes remain future data-model work.
- Added regression coverage for filtering, ordering, and exception age calculations.
- Application-only change. No hosted Supabase schema, worker, secrets, or scheduler were changed.

## 2026-12-28 — Workspace-derived operational metrics

- Replaced illustrative sample KPI values with current workspace metrics for task completion, overdue active tasks, unresolved exceptions, and accounts needing attention.
- Defined the completion denominator as all current tasks; overdue excludes completed tasks; unresolved exceptions exclude resolved records; account attention counts at-risk and critical accounts.
- Account health is shown as unavailable when the account query fails, rather than presenting a misleading zero.
- Added regression tests for the metric formulas and empty-workspace behavior.
- No KPI targets, historical comparisons, or trend claims are shown because the workspace does not yet define verified target values or historical snapshots.
- Application-only change. No hosted Supabase schema, worker, secrets, or scheduler were changed.

## 2026-12-28 — Account audit immutability validation

- Added explicit pgTAP assertions that authenticated users have no direct INSERT, UPDATE, or DELETE privileges on `account_activity`; trusted trigger writes remain the audit path.
- Passed the complete disposable Supabase migration/pgTAP suite, including the new immutability assertions.
- Passed the disposable Edge Function lifecycle integration across task, exception, and account-health events, including idempotency and controlled retry/failure scenarios.
- Passed build, lint, TypeScript, reliability unit tests, Edge Function type-check, and GitHub Pages build/deployment.
- Validation ran against disposable local infrastructure only. The account-audit migration remains unapplied to hosted Supabase.

## 2026-12-28 — Workspace account audit history

- Added an append-only `account_activity` table and trigger that records account creation, meaningful field changes, and deletion snapshots.
- Audit entries retain the authenticated actor and only the changed old/new values; no-op updates are ignored.
- Workspace members can read their own workspace audit history, while direct insert/update/delete access is denied.
- Connected the dashboard's activity panel to live audit rows and refreshes it after account mutations. If the migration is not present in an environment, the rest of the workspace remains usable and the panel explains why history is unavailable.
- Added pgTAP coverage for audit snapshots, actor attribution, no-op suppression, viewer access, and non-member isolation.
- The migration is local/CI-tested only; no hosted Supabase schema was changed.

## 2026-12-28 — Exception and account automation worker integration

- Extended the disposable Edge Function integration to process `exception.created`, `exception.status_changed`, and `account.health_changed` events.
- Verified exception-triggered task creation, account-triggered exception creation, execution history, idempotent repeat invocation, and prevention of recursive events from automation-created exceptions.
- The same disposable workflow also validates unsupported-action failure, safe error history, and repeat retry attempts. No hosted Supabase project or credentials are used.

## 2026-12-28 — Disposable worker failure and retry integration

- Added an isolated synthetic workspace and unsupported-action fixture to exercise the real Edge Function failure path.
- Verified failed execution history, safe error redaction, retry scheduling, a second attempt, and that unsupported actions do not create domain records.
- Extended the worker integration workflow with deterministic retry-delay release in the disposable database; no hosted services or secrets are used.

## 2026-12-28 — Automation trigger coverage and worker CI hardening

- Added pgTAP regression coverage for exception creation, exception status changes, and account-health changes, including payload correctness, unchanged-value suppression, and authenticated denial of private outbox reads.
- Fixed the disposable worker integration to load its random one-run secret before the local Supabase stack starts, then exercise the Edge Function served by that stack.
- Masked ephemeral credentials in Actions logs and verified the full task-status trigger → outbox → worker → action → execution-history lifecycle, including rejected requests and safe repeat invocation.
- CI, database security, automation worker integration, and Pages deployment passed on commit `8e65cda`.
- Database trigger capture is covered for all supported event types; full worker end-to-end execution for exception/account events and controlled failure/retry scenarios remain open.
- No hosted Supabase schema, credentials, production data, or scheduler was changed.

## 2026-12-28 — Disposable automation worker integration in CI

- Added a synthetic SQL fixture and a dedicated GitHub Actions workflow that starts a disposable local Supabase stack and runs the database regression suite.
- The workflow starts the real Edge Function locally with a random one-run secret, exercises authentication/method/payload rejection and a successful event plus repeat invocation, requires exactly one queued event, then verifies the processed outbox event, single created task, and successful execution-history row.
- No repository secrets, hosted Supabase projects, hosted credentials, production data, or schedulers are used. Exception/account trigger coverage and controlled failure/retry integration scenarios remain open.

## 2026-12-28 — CI test discovery fix

- Renamed the opt-in local worker HTTP smoke utility so Node's default `--test` discovery does not execute it as a test file without local worker credentials.
- Kept the dedicated `npm run test:automation-worker` command and local-only validation procedure unchanged.
- CI-only test-discovery correction; no hosted Supabase resources or secrets were changed.

## 2026-12-28 — Local automation worker HTTP smoke test

- Added `npm run test:automation-worker` for a disposable local Supabase/Edge Function environment.
- The smoke test verifies missing and incorrect worker secrets, method rejection, invalid request bodies, one successful event-processing pass, and safe repeat invocation without reclaiming a completed event.
- Documented the required local setup and the remaining manual UI/event-creation checks in `docs/automation-validation.md`.
- This test is opt-in and is not run against hosted Supabase; no hosted database, secrets, worker deployment, or scheduler were changed.

# Changelog

## 2026-12-28 — Automation retry payload immutability regression

### Reliability
- Added a pgTAP regression test proving an idempotent action retry returns its original result only when the action payload is unchanged.
- Verify that a changed payload for the same event/rule/action identity is rejected for manual review rather than silently reusing the earlier receipt.
- Updated the local automation validation runbook to document this retry-safety boundary.
- Repository-only change; no hosted Supabase schema, worker, secrets, or scheduler were changed.

## 2026-12-28 — Hosted milestone and automation migration documentation alignment

- Corrected the roadmap to distinguish the already-applied hosted account schema from the still-pending separate-identity CRUD and role checks.
- Updated the shared-storage guide to state that all four automation migrations remain unapplied to hosted Supabase; the worker, secret, and scheduler remain inactive.
- Documentation-only update. No hosted database, Edge Function, secrets, or scheduler were changed.


## 2026-12-28 — Local automation validation command fix

- Corrected the local worker `curl` example to use valid shell line continuations, so the documented manual invocation can be copied and run as written.
- Documentation-only change; no hosted Supabase resources or secrets were changed.

## 2026-12-28 — Automation calendar-date database regression

### Validation
- Added pgTAP coverage proving the trusted SQL action RPC rejects impossible calendar dates, complementing strict JavaScript worker validation.
- Clarified the database-level validation boundary in the automation architecture guide.
- No hosted Supabase schema or worker configuration was changed.

---

## 2026-12-28 — Automation exception-loop prevention

### Reliability
- Added an additive database migration that checks the transaction-local automation-action guard before emitting exception events.
- Prevented automation-created exceptions from recursively enqueueing `exception.created` events while preserving events for manually created or updated exceptions.
- Added a pgTAP regression test for the automation action → exception insert → outbox boundary.
- Updated the local validation runbook and automation architecture to include the new migration and regression check.

### Validation boundary
- Repository changes only. The new migration has not been applied to hosted Supabase, and the worker remains undeployed.

---

## 2026-12-28 — Automation worker input and error hardening

### Reliability and security
- Reject malformed, non-object, unknown-field, and out-of-range worker request bodies instead of silently falling back to a default batch.
- Redact database/provider error details from workspace-visible execution history and HTTP responses; retain only safe error categories and restricted server-side error names.
- Add regression tests for worker request parsing, error redaction, exact-match conditions, and allowlisted action validation.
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
