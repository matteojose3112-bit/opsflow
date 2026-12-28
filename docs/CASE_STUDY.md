# OpsFlow — business operations workspace case study

## Business scenario

A growing small business or service team needs a clearer way to coordinate daily work. Tasks, deadlines, ownership, customer/account context, and operational exceptions can become difficult to manage when teams rely on separate lists or informal updates. Managers need to see what is assigned, what is overdue, which issues need attention, and what changed—while keeping access appropriate to each team member's role.

This is a portfolio project using synthetic/test data, not a commissioned client implementation. No quantified productivity or revenue outcome is claimed.

## Solution

OpsFlow is a workspace-oriented operations platform that brings task coordination, exception management, account context, operational history, reporting, and internal automation into one interface.

The application uses Supabase authentication and PostgreSQL row-level security for workspace-scoped data. Role-aware controls distinguish owner, admin, member, and viewer capabilities where implemented.

## Business capabilities demonstrated

- **Task coordination:** organize work by owner, priority, due date, and status; search and filter active work by date.
- **Exception management:** triage operational issues by severity, status, age, owner label, and resolution note.
- **Account context:** manage workspace-scoped accounts and monitor account health.
- **Operational visibility:** calculate current-state metrics from loaded workspace records and distinguish missing data from a real zero.
- **Auditability:** record task, exception, and account changes with actor attribution and changed-field snapshots in an append-only ledger.
- **Operational reporting:** compare rolling activity periods and inspect weekly, entity, and action breakdowns from recorded audit events.
- **Workspace separation:** switch between workspaces available to the signed-in user.
- **Role-aware access:** enforce access through database policies as well as interface controls.
- **Internal automation:** configure supported event rules and inspect execution history, backed by a transactional outbox and trusted worker.

## Example operator workflow

1. Sign in and select a workspace the user belongs to.
2. Review current tasks, overdue work, account health, and open exceptions.
3. Filter and prioritize exceptions; update ownership or record a resolution note when the schema is available.
4. Review the operational activity timeline and reporting panel when the audit migration is installed and events have been recorded.
5. Configure a supported internal automation rule and inspect its execution history in a validated environment.

## Implementation and verification

**Application:** React 19, TypeScript, Vite, and Supabase Auth.

**Data and access:** PostgreSQL, row-level security, workspace membership, role-based policies, and typed workspace-scoped reads and mutations.

**Automation:** workspace-scoped rules, a private transactional event outbox, and a trusted Supabase Edge Function worker with atomic claims, lease-token fencing, bounded retries, safe error reporting, and idempotent internal actions.

**Delivery and testing:** GitHub Actions, GitHub Pages, disposable Supabase database/pgTAP tests, Node reliability tests, and an HTTP-level worker integration against a disposable local stack.

The application code, migrations, and worker lifecycle are tested in the repository. Hosted services are a separate validation boundary: the initial workspace/security/account foundation is configured and sign-in/dashboard loading were smoke-tested, while the newer audit/activity and exception-resolution migrations and all automation migrations remain unapplied to hosted Supabase. The worker, secret, and scheduler are not deployed/configured there.

## Scope and limitations

- The deployed application is a portfolio MVP, not a production-validated multi-tenant business system.
- Hosted multi-identity authorization, workspace isolation, account CRUD permissions, and cross-session updates still require testing with distinct identities.
- Operational activity and historical reporting require the pending `202612280004_operational_activity.sql` migration and newly recorded events; no pre-migration history is fabricated.
- Exception resolution metadata requires the pending `202612280003_exception_resolution.sql` migration.
- Internal automation is implemented and end-to-end tested against disposable CI infrastructure, but hosted activation requires a separately confirmed staging project, migration review, worker deployment, secret configuration, and manual validation.
- Exception owner assignment currently persists an editable owner label, not a relational assignment to a workspace member.
- Browser session tokens use localStorage; the session-storage threat model and recovery/revocation flows require further review.
- Hosted schema changes require explicit authorization. CI database checks use disposable infrastructure.
- Use synthetic/demo information only; do not enter real customer, confidential, or sensitive business information.

## Business relevance

OpsFlow demonstrates how business operations can be structured around clear ownership, exception triage, workspace boundaries, role-aware access, auditability, and repeatable internal processes. It provides a concrete foundation for discussing operations dashboards, process design, and internal workflow automation with prospective clients.
