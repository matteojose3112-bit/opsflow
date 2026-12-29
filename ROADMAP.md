# OpsFlow Roadmap

OpsFlow is a workspace-oriented business operations and internal automation portfolio project.

**Working method:** Learn → Build → Test → Understand → Improve → Repeat

Implementation status and hosted-environment validation are tracked separately. A passing disposable CI test does not imply that a hosted Supabase migration or worker is active.

## Current release — Portfolio MVP

**Status: Application implemented, deployed, and continuously validated · Hosted foundation configured · Staging validation remains**

### Delivered application capabilities

- [x] Keyboard skip navigation, visible focus states for interactive controls, semantic active navigation state, and reduced-motion-aware section navigation.

- [x] React + TypeScript + Vite operations workspace deployed to GitHub Pages.
- [x] Supabase email/password authentication and workspace membership loading.
- [x] Workspace switching and role-aware task/exception access controls.
- [x] Workspace ownership protections and owner-only atomic ownership transfer.
- [x] Workspace-scoped account records, health indicators, and account workflows.
- [x] Task search, status filters, ownership, priorities, due dates, and overdue/today/next-seven-day filters.
- [x] Current-state operational metrics calculated from loaded tasks, exceptions, and accounts.
- [x] Exception management queue with severity/status/search filters, priority ordering, age, and due dates.
- [x] Persistent exception owner labels and resolution notes with resolver/time metadata in the repository schema.
- [x] Append-only operational activity ledger for task, exception, and account changes, with actor attribution and field-level snapshots.
- [x] Operational reporting with rolling 30-day comparison, weekly activity, and entity/action breakdowns.
- [x] Workspace-scoped internal automation rules, private transactional outbox, trusted worker, execution history, idempotent actions, bounded retries, and stale-worker fencing.
- [x] Automation Center for rule management and run-history inspection.
- [x] Disposable Supabase database/security regression suite and real Edge Function worker lifecycle integration in GitHub Actions.
- [x] Portfolio README, screenshots, business case study, architecture notes, security guide, automation design, validation runbook, and manual QA checklist (execution pending).

### Hosted setup already verified

- [x] Initial workspace, ownership-security, and account migrations applied to the confirmed hosted Supabase project.
- [x] Initial OpsFlow workspace created and signed-in account assigned the owner role.
- [x] Deployed sign-in and dashboard loading smoke-tested.
- [x] GitHub Pages deployment configured for the project path.

### Remaining hosted validation and activation gates

- [ ] Verify anonymous access denial and owner/admin/member/viewer/non-member permissions using distinct hosted test identities.
- [ ] Verify account create/update/delete permissions and cross-workspace isolation using separate identities.
- [ ] Verify workspace switching and shared updates across separate browser sessions.
- [ ] Apply the account-audit, exception-resolution, and unified operational-activity migrations only to a confirmed staging project after backup, review, and separate explicit authorization.
- [ ] Verify the activity timeline and reporting against real staging events after the activity migration is applied.
- [ ] Complete local manual UI checks for automation rule creation, trigger execution, and run-history presentation.
- [ ] Apply the four automation migrations to a confirmed staging project only after separate explicit authorization.
- [ ] Deploy the Edge Function to staging, configure a dedicated server-side worker secret, and manually validate the worker before considering a scheduler.
- [ ] Validate hosted retries, idempotency, workspace isolation, role boundaries, and failure recovery.
- [ ] Review session-token storage, password recovery, email confirmation, revocation, and cross-tab behavior.
- [ ] Perform a documented desktop/mobile and keyboard-accessibility pass.

**Safety boundary:** The audit/activity and exception-resolution migrations are not applied to hosted Supabase. The automation migrations are not applied; the Edge Function is not deployed; no worker secret or scheduler is configured. Do not use real customer or confidential data. OpsFlow remains a portfolio MVP, not a production-validated multi-tenant system.

## Maintenance review — 2026-12-29

- [x] Verify the current main-branch CI run [#392](https://github.com/matteojose3112-bit/opsflow/actions/runs/52522506491) and GitHub Pages deployment [#283](https://github.com/matteojose3112-bit/opsflow/actions/runs/52522506527) on commit `ccfa4a376a583b01bbe63651290692ddfdbb4461`.
- [x] Record the keyboard skip link, visible focus states, semantic active navigation, and reduced-motion support in the current implementation.
- [x] Add `docs/MANUAL_QA.md` covering the public UI, role/tenant isolation, task/exception/account workflows, local automation checks, accessibility, and hosted-staging gates.
- [x] Merge dependency PR #34 (Supabase CLI setup action) after migration/pgTAP and build checks passed.
- [x] Merge dependency PR #35 (Vite, React plugin, Oxlint) after build/lint and disposable worker lifecycle checks passed.
- [ ] Review TypeScript 7 dependency PR #36; build/lint passed, but keep it open until the full relevant regression suite is verified.
- [x] Merge dependency PR #34 (Supabase CLI setup action) after migration/pgTAP and build checks passed.
- [x] Merge dependency PR #35 (Vite, React plugin, Oxlint) after build/lint and disposable worker lifecycle checks passed.
- [ ] Review TypeScript 7 dependency PR #36; build/lint passed, but keep it open until the full relevant regression suite is verified.
- [ ] Execute manual browser/accessibility checks and record actual environments and results.
- [ ] Complete hosted multi-identity authorization, account CRUD, session-security, and workspace-isolation validation.
- [ ] Keep audit/activity and exception-resolution migrations, automation migrations, worker deployment, secrets, and scheduler inactive until separately reviewed and authorized.

The CI and Pages results verify repository build/test/deployment only. They do not establish hosted multi-user security or automation activation.

## Future direction

### External integrations

- [ ] Define a documented integration boundary for external systems.
- [ ] Explore CRM/customer-data integrations and selected record synchronization.
- [ ] Add secure inbound webhook verification, rate-limit handling, retries, and integration audit trails.
- [ ] Introduce integrations only after the internal hosted automation lifecycle passes staging validation.

### Deeper operations intelligence

- [ ] Define business-owned KPI targets with explicit formulas and reporting windows.
- [ ] Add richer task sorting and saved operational views where real workflows justify them.
- [ ] Consider scheduled triggers and escalation actions after hosted automation reliability is established.
- [ ] Explore Power BI or executive reporting only when verified shared data and customer requirements justify it.

## Product principle

> Start with the data. Turn it into information. Turn information into action.

The current portfolio release demonstrates the core operations workflow and a carefully bounded internal automation design. The next meaningful milestone is hosted staging validation—not adding complexity to the dashboard before its security and operational boundaries are verified.

---

Review date: 2026-12-29
