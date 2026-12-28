# OpsFlow automation architecture

## Goal

Evolve OpsFlow into a deterministic business workflow system. Automations respond to verified domain events, evaluate explicit rules, and execute a small allowlist of safe actions. AI is not part of the execution authority.

## Architecture

1. **Domain records** — workspace-scoped tasks, operational exceptions, and accounts remain the source of truth.
2. **Transactional event outbox** — PostgreSQL triggers insert compact event records in the same transaction as relevant domain changes. If the domain write rolls back, its event rolls back too.
3. **Rule catalog** — workspace-scoped rules define a supported trigger, scalar equality conditions, an enabled flag, and a bounded list of actions. Owners/admins manage rules.
4. **Trusted worker** — a Supabase Edge Function authenticates with a dedicated worker secret, claims events through an atomic database function, evaluates rules, validates action payloads, and records outcomes. Browser clients never process the queue and never receive service-role credentials.
5. **Execution history** — workspace members can inspect run outcomes, while only the trusted worker writes run state.
6. **Action receipts** — a private ledger commits each internal action and its idempotency receipt in one database transaction, preventing duplicate tasks/exceptions after retries.

## Supported event types

| Event | Captured when |
| --- | --- |
| `task.status_changed` | A task status changes |
| `exception.created` | An operational exception is created manually |
| `exception.status_changed` | An exception status changes |
| `account.health_changed` | An account health value changes |

Events carry compact context rather than copying complete records. The outbox is private to the server-side worker. Exceptions created by an automation action are intentionally excluded from the event stream to prevent recursive automation loops; manually created exceptions still emit events.

## Initial internal actions

- `create_task` — create a follow-up task in the same workspace.
- `create_exception` — create an operational exception in the same workspace.

Action schemas reject unknown fields, unsupported enum values, invalid lengths, and unsupported action types. Conditions use exact equality against allowlisted fields from the triggering event. No arbitrary SQL, URLs, scripts, or user-provided code may be executed.

## Reliability model

- Claim events atomically with `FOR UPDATE SKIP LOCKED`, a bounded batch size, and a time-limited lease.
- Recover stale leases after worker crashes. Every claim rotates a private lease token; action, completion, and failure RPCs verify that token, so an expired worker cannot mutate an event after it has been reclaimed.
- Use a stable run key for each event/rule pair.
- Use a stable action key for each event/rule/action position.
- Commit an action and its receipt together; a retry returns the stored result rather than creating another record.
- Reject a changed action payload on retry so an edited rule cannot silently change an in-flight execution.
- Apply bounded attempts and exponential retry delays, then move exhausted events to a terminal failed state.
- Record structured run outcomes without storing secrets or complete business records.
- Set a transaction-local guard while creating an exception from an automation action, preventing that insert from recursively enqueueing another `exception.created` event.

## Security model

- Rules are visible to workspace members and writable only by owners/admins.
- Event records and action receipts are not readable or writable by authenticated browser roles.
- Run history is readable by workspace members but writable only by the trusted worker.
- Worker RPCs are executable only by `service_role`.
- The Edge Function has JWT verification disabled only because it uses a dedicated `AUTOMATION_WORKER_SECRET` header check. Keep this secret server-side and rotate it if exposed.
- The Supabase service-role key is read only from the Edge Function environment. Never use it in browser code or `VITE_*` variables.

## Deployment boundary

The worker and its supporting migration are repository code until separately deployed. Before running it:

1. Apply the automation foundation, worker, lease-ownership, and `202612280001_automation_exception_loop_guard.sql` migrations after the workspace/account migrations, using the approved Supabase migration process.
2. Deploy the Edge Function with `supabase functions deploy automation-worker`.
3. Set a high-entropy `AUTOMATION_WORKER_SECRET` using Supabase function secrets.
4. Invoke it only from a trusted scheduler or operator using POST and the `x-automation-worker-secret` header.

No scheduler is configured by this change. The worker is not active until the migration, function deployment, secret, and invocation schedule are deliberately configured. Hosted Supabase has not been changed by repository work.

## Current implementation boundary

The first migration adds the rule catalog, event outbox, run ledger, role policies, and domain triggers. The worker milestones add atomic claiming, lease recovery, retry handling, strict condition/action validation, idempotent internal actions, and exception-loop prevention. The Automation Center UI is implemented: owners/admins can create, edit, enable/pause, and delete rules; workspace members can view recent runs. The form exposes the supported triggers, a single exact-match condition, and one allowlisted create-task or create-exception action. A scheduler, external integrations, and hosted validation remain separate milestones.


## Validation procedure

The shared condition/action/request-validation helpers have regression coverage in `supabase/functions/_shared/automation.test.js`, discovered by the repository `npm test` suite. Action validation includes real calendar-date checks so malformed due dates are rejected before reaching PostgreSQL; the database action RPC also has a regression test for impossible dates. pgTAP coverage includes the exception-loop guard. The CI workflow also type-checks the Edge Function. These checks validate helper and database behavior; they do not replace the disposable database end-to-end worker invocation described below.

Use [the automation validation runbook](./automation-validation.md) for the disposable local database test, local Edge Function invocation, authentication/retry/idempotency checks, and the separate hosted-staging gate. It intentionally keeps production deployment out of scope.
