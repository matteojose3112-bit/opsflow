# OpsFlow architecture

## System overview

OpsFlow separates the browser application, workspace data boundary, audit trail, and privileged automation execution path.

```mermaid
flowchart TB
  U[Workspace user] --> UI[React + TypeScript app]
  UI --> AUTH[Supabase Auth]
  UI --> API[Supabase Data API]
  API --> RLS[PostgreSQL tables + Row Level Security]
  RLS --> DOMAIN[Tasks · Exceptions · Accounts]
  DOMAIN --> TRIGGERS[Transactional database triggers]
  TRIGGERS --> OUTBOX[(Private automation event outbox)]
  DOMAIN --> AUDIT[(Append-only operational activity)]
  UI --> HISTORY[Activity timeline + reporting]
  HISTORY --> AUDIT
  ADMIN[Workspace owner/admin] --> RULES[Automation Center]
  RULES --> CATALOG[(Workspace automation rules)]
  SCHED[Trusted operator / scheduler] --> WORKER[Supabase Edge Function worker]
  WORKER --> OUTBOX
  WORKER --> CATALOG
  WORKER --> ACTIONS[Allowlisted internal actions]
  ACTIONS --> DOMAIN
  WORKER --> RUNS[(Automation execution history)]
  UI --> RUNS
```

The diagram describes the repository architecture. The hosted project currently has only the initial workspace/security/account foundation applied. The newer audit/activity, exception-resolution, and automation migrations are still pending there; the worker, secret, and scheduler are not deployed/configured.

## Main application boundaries

| Component | Responsibility |
| --- | --- |
| React + TypeScript | Workspace UI, input validation, loading/error states, and role-aware affordances |
| Supabase Auth | Email/password identity and session lifecycle |
| PostgreSQL + RLS | Authoritative workspace membership and data access boundary |
| Domain tables | Tasks, operational exceptions, accounts, and workspace records |
| Operational activity ledger | Append-only history of meaningful task, exception, and account changes |
| Automation rule catalog | Workspace-scoped supported triggers, conditions, and allowlisted actions |
| Private event outbox | Transactional queue of domain events; inaccessible to browser roles |
| Edge Function worker | Authenticated server-side event processing, retry handling, and action execution |
| Execution history | Workspace-visible run outcomes written only by the trusted worker |

## Automation event lifecycle

```mermaid
sequenceDiagram
  participant App as Browser app
  participant DB as PostgreSQL
  participant Queue as Private outbox
  participant Worker as Trusted Edge Function
  participant Run as Execution history
  App->>DB: Update workspace record
  DB->>Queue: Insert event in same transaction
  Worker->>Queue: Claim event with expiring lease
  Worker->>DB: Load matching workspace rules
  Worker->>DB: Execute allowlisted action + idempotency receipt
  Worker->>Run: Record success / skipped / safe failure
  Worker->>Queue: Complete or schedule bounded retry
```

Key safeguards include atomic claims, per-claim lease-token fencing, bounded retries, strict action validation, payload immutability on retry, idempotency receipts, redacted workspace-visible errors, and an exception-loop guard.

## Data and trust boundaries

- Browser configuration may contain only the Supabase project URL and public publishable/anon key.
- The browser must never receive the Supabase service-role key or the automation worker secret.
- PostgreSQL RLS is the security boundary for workspace data; UI controls are not a substitute.
- The outbox, action receipts, and worker-written run state are private to trusted server-side execution.
- Automation actions are allowlisted internal operations. Arbitrary SQL, shell commands, scripts, or user-supplied URLs are not executed.
- Operational reporting is derived only from recorded audit events. It does not reconstruct historical activity from current-state records.
- CI database and worker integration tests use disposable local Supabase infrastructure, not the hosted project.

## Hosted activation checklist

1. Confirm a separate staging Supabase project and verify its project reference.
2. Review migration history, pending migrations, and a recoverable backup.
3. Obtain explicit authorization for the staging schema changes.
4. Apply only the reviewed migrations using the approved deployment process.
5. Validate owner, admin, member, viewer, and non-member access with distinct test identities.
6. Deploy the Edge Function and set a new high-entropy worker secret in the same staging project.
7. Invoke the worker manually with synthetic events and validate success, retries, idempotency, and isolation.
8. Keep the scheduler disabled until manual staging validation passes.

See [shared storage and security](./shared-storage.md) and the [automation validation runbook](./automation-validation.md) before making hosted changes.
