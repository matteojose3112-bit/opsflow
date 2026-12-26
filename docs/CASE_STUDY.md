# OpsFlow — business operations workspace case study

## Business scenario

A growing small business or service team needs a clearer way to coordinate daily work. Tasks, deadlines, ownership, and operational exceptions can become difficult to manage when teams rely on separate lists or informal updates. Managers need to know what is assigned, what is overdue, and which issues require attention—while keeping access appropriate to each team member's role.

This is a portfolio project using test and illustrative data, not a commissioned client implementation.

## Solution

OpsFlow is a workspace-oriented operations dashboard that brings task ownership, due dates, priorities, operational exceptions, account context, and internal automation into a shared interface.

The application uses Supabase authentication and PostgreSQL row-level security for workspace-scoped task and exception data. Role-aware controls distinguish member, viewer, editor, admin, and owner capabilities where implemented.

## Business capabilities demonstrated

- **Task coordination:** organize work by owner, priority, due date, and status.
- **Exception handling:** record and triage operational issues by severity, owner, and status.
- **Workspace separation:** switch between workspaces available to the signed-in user.
- **Role-aware access:** apply read and write restrictions in both the interface and database policies.
- **Account context:** manage workspace-scoped account records through the implemented application workflows.
- **Internal automation foundation:** configure workspace rules and review execution history, backed by an event outbox and trusted worker design.

## Example operator workflow

1. Sign in and select a workspace the user belongs to.
2. Review tasks and operational exceptions scoped to that workspace.
3. Prioritize overdue or high-severity work and update statuses.
4. Use account context to connect operational work with the relevant business account.
5. Where enabled, review workspace automation rules and execution history.

## Implementation and verification

**Application:** React, TypeScript, Vite, and Supabase Auth.

**Data and access:** PostgreSQL tables, row-level security policies, workspace membership, role-based restrictions, and typed workspace-scoped reads and mutations.

**Automation:** workspace-scoped rules, transactional event outbox, and a trusted server-side worker foundation with atomic claims, lease-token fencing, bounded retries, validation, and idempotent internal actions.

**Delivery and testing:** GitHub Actions, GitHub Pages, disposable local Supabase configuration, and database regression tests.

The current-main application code and local database regression workflow have been tested. The deployed application and the hosted Supabase database are separate validation boundaries.

## Scope and limitations

- The account-management migration has been merged to the repository but has not been applied to the hosted Supabase project; hosted account workflows are therefore not considered live-validated.
- Multi-user isolation, workspace switching, viewer restrictions, and anonymous-access denial still require hosted validation with separate test identities.
- Some dashboard KPIs and recent activity remain illustrative sample data rather than live reporting.
- Real-time subscriptions, shared account/activity persistence beyond the implemented records, and import of previous browser-local demo edits are not implemented.
- Hosted Supabase changes require explicit authorization; CI database checks use a disposable local test stack.
- OpsFlow is a deployed portfolio MVP, not a production-validated operations platform. Use synthetic data only.

## Business relevance

OpsFlow demonstrates how business operations can be structured around clear ownership, exception triage, workspace boundaries, role-aware access, and repeatable internal processes. It provides a concrete foundation for discussing operations dashboards, workflow design, and operational automation with a prospective client.

No quantified productivity improvement, cost reduction, or other real-world business outcome is claimed.
