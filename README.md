# OpsFlow

**Operational clarity, every day.**

OpsFlow is a workspace-based business operations platform for organizing tasks, triaging exceptions, managing account context, tracking operational changes, and understanding recent activity.

[![Live demo](https://img.shields.io/badge/demo-live-brightgreen)](https://matteojose3112-bit.github.io/opsflow/)
[![Built with React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Powered by Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3FCF8E?logo=supabase&logoColor=white)](https://supabase.com/)

## Live demo

**[Open OpsFlow](https://matteojose3112-bit.github.io/opsflow/)**

The hosted application connects to Supabase. Email/password authentication, workspace membership, and the initial owner workspace have been configured and the signed-in dashboard has been smoke-tested.

> This is a portfolio MVP, not a production-validated multi-tenant business system. Use synthetic/demo information only. Multi-identity authorization, broader hosted role/isolation checks, and session-security review remain outstanding.

## What it demonstrates

OpsFlow explores a practical business-systems problem: teams often spread tasks, ownership, customer/account context, and operational issues across disconnected tools. OpsFlow brings those workflows into one workspace-oriented interface.

### Core capabilities

- Workspace dashboard with current-state operational metrics and clear calculation boundaries.
- Task tracking with ownership, priority, due dates, status, search, and date filters.
- Exception management with severity/status filters, prioritization, ownership, and resolution notes.
- Workspace-scoped account records and account-health tracking.
- Unified chronological activity ledger for task, exception, and account changes, with actor attribution and changed-field snapshots.
- Operational reporting with rolling 30-day activity comparisons, weekly trends, and entity/action breakdowns.
- Workspace membership, role-aware access, and workspace switching.
- Keyboard skip navigation, visible focus indicators, and reduced-motion-aware section navigation.
- Internal workflow automation rules, event outbox, trusted worker, and Automation Center.

### Screenshots

The following screenshots show the OpsFlow interface. Open the [screenshots folder](./docs/screenshots/) to view the image files individually.

![OpsFlow application screenshot 1](docs/screenshots/opsflow%201.png)

![OpsFlow application screenshot 2](docs/screenshots/opsflow%202.png)

![OpsFlow application screenshot 3](docs/screenshots/opsflow%203.png)

## Technology

- **React + TypeScript** — application interface and domain models.
- **Vite** — development server and production build.
- **Supabase Auth** — email/password authentication and sessions.
- **PostgreSQL + Row Level Security** — workspace-scoped data and access policies.
- **Supabase Edge Functions** — trusted automation worker.
- **GitHub Actions** — CI, disposable database/security tests, worker integration tests, and deployment.
- **GitHub Pages** — portfolio demo hosting.
- **Oxlint** — linting.

## Current implementation status

**Deployed portfolio MVP · Hosted workspace foundation configured · Advanced audit and automation services not activated on hosted Supabase**

The app is deployed at GitHub Pages and connects to the OpsFlow Supabase project. The initial workspace/security/account migrations have been applied to the hosted database. An OpsFlow workspace was created, the signed-in account was assigned the owner role, and the dashboard was smoke-tested.

The repository includes the operational activity ledger, reporting interface, exception-resolution data model, internal automation rules, event outbox, trusted worker, and Automation Center. A dedicated [manual QA checklist](./docs/MANUAL_QA.md) records the remaining browser, accessibility, role/isolation, and hosted-staging verification; it has not yet been executed. Database migrations and worker lifecycle tests run against disposable Supabase infrastructure in CI. However, the newer activity/audit and exception-resolution migrations have not been applied to hosted Supabase. The automation migrations and Edge Function worker are also not deployed there; no worker secret or scheduler is configured. These capabilities are implemented and tested in the repository, but their hosted backend functionality is not active.

### Data and verification boundaries

| Area | Current status |
| --- | --- |
| Authentication | Hosted email/password sign-in tested |
| Workspace and membership | Initial hosted schema applied; owner workspace created |
| Tasks and operational exceptions | Supabase-backed workspace records |
| Accounts | Hosted accounts migration applied; broader CRUD and role validation still required |
| Current-state dashboard metrics | Calculated from loaded workspace records |
| Unified activity history and 30-day reporting | Implemented in app; newer audit migration not yet applied to hosted Supabase |
| Exception resolution notes and resolver metadata | Implemented; migration tested in disposable CI, hosted application pending |
| Multi-user isolation and role boundaries | Further hosted testing with separate identities required |
| Internal automation | Implemented and end-to-end tested in disposable CI; hosted activation pending |
| External integrations | Not enabled |

Operational history begins only after its audit migration is applied; the reporting interface does not fabricate pre-migration history or sample trends.

Do not enter real customer, confidential, or sensitive business information. A successful sign-in and dashboard smoke test do not establish production security or full multi-user validation.

## Latest repository verification — 2026-12-29

Current `main` commit `98d3303f9252bfb98ac03082f81b69ad7e031a14` passed CI [run #397](https://github.com/matteojose3112-bit/opsflow/actions/runs/52523958133) and GitHub Pages deployment [run #288](https://github.com/matteojose3112-bit/opsflow/actions/runs/52523958248). Dependency PRs #34 and #35 were merged after their migration/worker/build checks passed; the TypeScript 7 update in PR #36 remains open for further regression verification. The [manual QA checklist](./docs/MANUAL_QA.md) is prepared but has not been executed. These repository checks do not establish hosted multi-identity authorization or automation activation.

## Local development

Requirements: Node.js 22 or a compatible supported version, and npm.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local` for authenticated workspace functionality.

Run the application checks:

```bash
npm run build
npm test
npm run lint
```

For database regression tests, use a disposable local Supabase stack:

```bash
supabase start
supabase test db
supabase stop --no-backup
```

## Deployment and security

The application is hosted at [matteojose3112-bit.github.io/opsflow](https://matteojose3112-bit.github.io/opsflow/). Vite is configured with `/opsflow/` as its project base path.

Only the public Supabase project URL and publishable/anon key belong in frontend configuration. **Never place a Supabase service-role key in browser code, `VITE_*` variables, or this repository.** Row Level Security—not secrecy of the public client key—must protect workspace data.

Read [docs/shared-storage.md](./docs/shared-storage.md) before changing Supabase configuration or data access. Hosted database changes and automation activation must be handled deliberately; local CI tests use a disposable database.

## Business case study and technical documentation

- [Reviewer guide](./docs/REVIEWER_GUIDE.md) — suggested product tour, repository map, validation commands, and hosted limitations.
- [Manual QA checklist](./docs/MANUAL_QA.md) — browser, keyboard, role/isolation, workflow, and hosted-staging checks; prepared but not executed.
- [Business case study](./docs/CASE_STUDY.md) — business scenario, workflows, implementation, and limitations.
- [Shared storage and access model](./docs/shared-storage.md) — workspace data, roles, RLS, and security boundaries.
- [System architecture](./docs/ARCHITECTURE.md) — application, data, audit, and trusted-worker boundaries.
- [Automation architecture](./docs/automation.md) — internal automation design.
- [Automation validation runbook](./docs/automation-validation.md) — local validation and hosted-staging safety gates.
- [Roadmap](./ROADMAP.md) — completed work and next milestones.
- [Changelog](./CHANGELOG.md) — implementation history.

## Project approach

**Learn → Build → Test → Understand → Improve → Repeat**

OpsFlow is part of a practical Business Systems & Automation portfolio: building useful operational tools, validating the underlying workflows, and documenting what is implemented versus what still needs verification.
