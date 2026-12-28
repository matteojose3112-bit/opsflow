# OpsFlow reviewer guide

## Start here

- **Live application:** [Open OpsFlow](https://matteojose3112-bit.github.io/opsflow/)
- **Source code:** [GitHub repository](https://github.com/matteojose3112-bit/opsflow)
- **Screenshots:** [Project screenshots](./screenshots/)
- **Business context:** [Case study](./CASE_STUDY.md)
- **System design:** [Architecture overview](./ARCHITECTURE.md)

The deployed application uses Supabase email/password authentication. No public demo credentials are published in this repository. If you have not been provisioned a demo identity, do not attempt to bypass authentication; use the source, screenshots, and technical documentation to review the implementation.

Use synthetic information only. This is a portfolio MVP, not a production-validated multi-tenant system.

## Suggested product tour

1. **Workspace overview** — review the current-state operational indicators. Task completion uses the current task set as its denominator; overdue tasks exclude completed work; unresolved exception counts exclude resolved items; account attention reflects non-healthy accounts. These are current-state metrics, not business targets.
2. **Task coordination** — inspect task ownership, priority, due dates, status, search, and date-based filters for overdue, due today, and the next seven days.
3. **Exception management** — inspect severity/status/search filters, priority ordering, record age, owner label, and the resolution-note workflow. Resolution metadata requires the pending exception-resolution migration in an environment.
4. **Account context** — review workspace-scoped account records and account-health indicators.
5. **Activity and reporting** — inspect the unified activity timeline and rolling 30-day comparison design. Hosted history is not populated until the operational-activity migration is applied and real events are recorded; no sample history is presented as actual activity.
6. **Automation Center** — review the supported event types, rule configuration, and run-history interface. Hosted rule execution is not active; the automation migrations, worker deployment, worker secret, and scheduler are pending a separately authorized staging rollout.

## What the automation demonstrates

The repository implements a controlled internal automation lifecycle:

- Domain changes enqueue events transactionally.
- A trusted Edge Function claims events using expiring leases.
- Rule conditions use supported exact-match fields.
- Actions are restricted to internal task and exception creation.
- Idempotency receipts prevent duplicate writes on retries.
- Stale-worker fencing prevents an expired worker from completing a reclaimed event.
- Bounded retries and safe error messages make failures inspectable.
- Automation-created exceptions are prevented from recursively re-enqueuing the same event type.

The worker lifecycle is exercised in GitHub Actions against a disposable local Supabase stack. This proves repository-level integration behavior, not hosted activation.

## Repository map

| Path | What to review |
| --- | --- |
| `src/` | React application, typed domain models, UI, and data access |
| `supabase/migrations/` | Workspace, security, audit, exception, and automation schema |
| `supabase/tests/` | pgTAP authorization, isolation, trigger, and reliability tests |
| `supabase/functions/automation-worker/` | Trusted Edge Function worker |
| `supabase/functions/_shared/` | Worker validation and safety helpers |
| `scripts/` | Disposable worker integration smoke tests |
| `.github/workflows/` | CI, database security tests, worker integration, and Pages deployment |
| `docs/ARCHITECTURE.md` | System boundaries and event lifecycle |
| `docs/shared-storage.md` | Hosted status, RLS, migration order, and security rollout gates |

## Validation commands

Application checks:

```bash
npm ci
npm run build
npm test
npm run lint
```

Database regression checks require Docker and the Supabase CLI. Use a disposable local stack only:

```bash
supabase start
supabase test db
supabase stop --no-backup
```

See [automation validation](./automation-validation.md) before running the worker locally.

## Hosted limitations

The initial workspace, ownership-security, and account migrations have been applied to the hosted Supabase project; sign-in and dashboard loading were smoke-tested. The account-audit, exception-resolution, and unified operational-activity migrations remain unapplied. The four automation migrations remain unapplied, the worker is not deployed, no worker secret is configured, and no scheduler is active. Multi-identity authorization, account CRUD permissions, workspace isolation, session security, and desktop/mobile accessibility still require validation.

Do not use this deployment for real customer, confidential, or sensitive business records.
