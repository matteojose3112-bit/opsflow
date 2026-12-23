# OpsFlow automation architecture

## Goal

Evolve OpsFlow from an operational dashboard into a deterministic business workflow system. Automations should respond to verified domain events, evaluate explicit rules, and execute a small allowlist of safe actions. AI is not part of the execution authority.

## Architecture

1. **Domain records** — workspace-scoped tasks, operational exceptions, and accounts remain the source of truth.
2. **Transactional event outbox** — PostgreSQL triggers insert compact event records in the same transaction as relevant domain changes. If the domain write rolls back, its event rolls back too.
3. **Rule catalog** — workspace-scoped rules define a supported trigger, JSON conditions, an enabled flag, and a bounded list of actions. Owners/admins manage rules.
4. **Trusted worker (next milestone)** — a server-side Supabase Edge Function or equivalent claims pending events, evaluates enabled rules, validates actions, and records each execution. Browser clients never process the queue and never receive service-role credentials.
5. **Execution history** — workspace members can inspect run outcomes, while only the trusted worker writes run state.

## Initial supported event types

| Event | Captured when |
| --- | --- |
| `task.status_changed` | A task status changes |
| `exception.created` | An operational exception is created |
| `exception.status_changed` | An exception status changes |
| `account.health_changed` | An account health value changes |

Events carry compact context rather than copying complete records. The outbox is private to the server-side worker.

## First internal actions

- `create_task` — create a follow-up task in the same workspace.
- `create_exception` — create an operational exception in the same workspace.

The worker must validate action names and payloads against strict schemas, enforce workspace identity from the event/rule records, and reject unknown fields or unsupported actions. No arbitrary SQL, URLs, scripts, or user-provided code may be executed.

## Reliability requirements

- Claim events atomically so concurrent workers cannot process the same event at once.
- Use a stable idempotency key derived from the event and rule IDs.
- Record one run per rule/event pair and make retries safe.
- Apply bounded retry attempts with backoff and a terminal failed state.
- Preserve useful error details without leaking secrets or full sensitive records.
- Ensure event creation and domain changes share a database transaction.
- Keep all external credentials server-side; never use `VITE_*` variables for secrets.

## Security model

- Rules are visible to workspace members and writable only by owners/admins.
- Event records are not readable or writable by authenticated browser roles.
- Run history is readable by workspace members but writable only by the trusted worker.
- RLS remains the workspace boundary for client-facing records.
- Hosted migrations and production credentials require separate explicit authorization.

## Current implementation boundary

The first migration adds the rule catalog, event outbox, run ledger, role policies, and database triggers. It does **not** implement a worker, schedule, action execution, or management UI. Until those components and their tests exist, OpsFlow has event capture infrastructure, not an active automation platform.

The migration is additive and has not been applied to hosted Supabase.
