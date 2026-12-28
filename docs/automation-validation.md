# Automation validation runbook

This guide validates the complete automation lifecycle in a disposable local Supabase stack first, then describes the gates for a separate hosted staging project. It is deliberately not a production deployment procedure.

## Safety rules

- Do not point these steps at the production Supabase project.
- Use synthetic records and disposable test identities only.
- Never commit `.env` files, worker secrets, service-role keys, or real customer data.
- The browser receives only the local/staging project URL and publishable/anon key. The service-role key stays in the Edge Function environment.
- Do not configure a recurring scheduler until manual staging invocations and failure recovery have passed.
- Hosted schema changes require separate explicit authorization. A successful local test or CI run is not authorization to change a hosted database.

## 1. Validate migrations and database behavior locally

Requirements: Docker, Node.js 22+, npm, and Supabase CLI.

From the repository root:

```bash
npm ci
npm run build
npm test
npm run lint
supabase start
supabase test db
```

The local database test command applies the repository migrations to the disposable local stack and runs the pgTAP suite. The migration order is:

1. `202610180001_shared_workspace.sql`
2. `202611170001_secure_workspace_ownership.sql`
3. `202611250001_workspace_accounts.sql`
4. `202612230001_automation_foundation.sql`
5. `202612230002_automation_worker.sql`
6. `202612230003_automation_lease_ownership.sql`
7. `202612280001_automation_exception_loop_guard.sql`
8. `202612280002_account_activity_audit.sql`

Confirm that all database tests pass, including the regression assertion that an automation-created exception does not enqueue another `exception.created` event. If a migration or test fails, stop here and fix it before deploying any function.

The `Automation worker integration` GitHub Actions workflow performs this database pass against a disposable local stack and exercises the Edge Function served by that stack with a random per-run secret. It verifies authentication/method/payload rejection, the task-status happy path and idempotent repeat, exception creation/status and account-health worker actions, resulting tasks/exceptions and execution history, and prevention of recursive events from automation-created exceptions. It also creates an isolated failing-rule fixture and verifies a safely recorded failure, bounded retry scheduling, a second attempt, and no domain write from the unsupported action. The pgTAP suite separately verifies all supported domain-to-outbox triggers, payloads, unchanged-value suppression, and private outbox access denial. The workflow uses no repository secrets and never connects to hosted Supabase.

## 2. Start the local application and worker

In a separate terminal, copy the local API URL and anon/publishable key from `supabase status` into the untracked `.env.local` file using the names in `.env.example`. Start the app:

```bash
npm run dev
```

Create an untracked local function environment file at `supabase/.env.local` containing a fresh random secret:

```bash
openssl rand -hex 32
```

Set the generated value as `AUTOMATION_WORKER_SECRET` in that file. Do not add the service-role key to the file unless the local Supabase CLI explicitly requires it; local Edge Function serving normally supplies the local Supabase environment variables. Never copy a hosted service-role key into this file.

Start the worker in another terminal:

```bash
supabase functions serve automation-worker --env-file supabase/.env.local
```

The function is served locally at `http://127.0.0.1:54321/functions/v1/automation-worker`.

Export the local worker secret in the shell where you will run the smoke test, then prepare exactly one pending event by using the local app as described below. Keep the secret in your local environment; do not paste it into chat or commit it.

Run the HTTP-level checks:

```bash
export AUTOMATION_WORKER_SECRET='[your-local-random-secret]'
npm run test:automation-worker
```

The script checks missing/wrong-secret rejection, method and payload validation, one successful event-processing invocation, and a second invocation that must not reclaim the completed event. It assumes the disposable queue has exactly one pending event and no unrelated work. The script does not create the event or verify UI rendering; those remain explicit manual checks below. An assertion failure means stop and inspect the local worker and database before proceeding.

## 3. Exercise a complete automation

Use only a disposable local workspace and synthetic data.

1. Sign in to the local app with a test identity that owns or administers the workspace.
2. Open Automation Center and create an enabled rule for `task.status_changed`.
3. Set a condition on `new_status` that matches the transition you will perform.
4. Configure the internal `create_task` action with a clearly synthetic title such as `[TEST] Automation follow-up`.
5. Change a task's status so the database trigger writes an outbox event.
6. Invoke the worker manually:

```bash
curl -i -X POST http://127.0.0.1:54321/functions/v1/automation-worker \
  -H "content-type: application/json" \
  -H "x-automation-worker-secret: $AUTOMATION_WORKER_SECRET" \
  -d '{"batch_size":10}'
```

7. Confirm the response reports the event as processed, exactly one synthetic follow-up task exists, and the run appears in Automation Center.
8. Invoke the worker again. Confirm the completed event is not processed again and no duplicate follow-up task appears.

If the local shell does not have the secret exported, read it from the local-only env file and pass it securely; never paste it into chat, a ticket, or a committed script.

## 4. Verify rejection and recovery behavior

Run these checks against the local function and disposable database:

- A request without the secret, or with a wrong secret, returns `401`.
- A non-POST request returns `405`.
- A batch size outside 1–25 returns `400`.
- An authenticated browser role cannot claim private events or write execution history.
- A workspace member can read only their workspace's rules and run history.
- A non-admin cannot create, edit, or delete rules.
- A condition mismatch creates a skipped run and no domain action.
- An invalid or unsupported action fails safely and does not create a domain record.
- Repeating an action with the same event/rule/action identity and unchanged payload does not create a duplicate; changing that payload on retry is rejected for manual review.
- Force an event lease to expire, reclaim it, and confirm the prior worker token cannot execute actions, complete, or fail the event.
- A failed attempt is rescheduled with a bounded delay; exhausted attempts become terminal.
- An automation-created exception does not recursively emit another `exception.created` event.

The pgTAP suite and Node tests cover core permission, claim, validation, idempotency, action-payload immutability, and exception-loop-prevention behavior. This manual pass adds the end-to-end function invocation and UI checks. Record any uncovered case as a test before treating the worker as ready.

## 5. Hosted staging gate (not production)

Only proceed when a separate Supabase staging project exists and you have explicitly approved changing that staging project.

1. Confirm the Supabase project reference in the dashboard before running any CLI command. It must identify the staging project, not production.
2. Ensure the staging project contains no real customer data. Take a recoverable backup or confirm the project's disposable status.
3. Review the migration history and pending migrations. The repository includes the workspace, ownership, account, automation-foundation, automation-worker, lease-ownership, and exception-loop-guard migrations listed above; do not assume every migration is pending.
4. Link the CLI to the staging project explicitly and run a dry run. Review the proposed migration set before applying anything.
5. Apply only the reviewed pending migrations after explicit authorization for that staging project.
6. Deploy `automation-worker` to the same staging project. Configure a new high-entropy `AUTOMATION_WORKER_SECRET` as a Supabase Edge Function secret. Do not reuse the local secret or expose the service-role key.
7. Keep the scheduler disabled. Invoke the function manually with a staging-only synthetic workspace and verify the same success, rejection, idempotency, and isolation checks.
8. Only after all checks pass, decide separately whether a scheduler should be configured. Start with a conservative interval and bounded batch size, and monitor failed runs.

Do not run `supabase db push`, `supabase functions deploy`, or `supabase secrets set` against a hosted project until its project reference has been verified and the change has been explicitly approved.

## 6. Completion criteria

Automation is ready for a controlled staging pilot only when:

- All repository CI and disposable local database tests pass.
- The local end-to-end trigger → outbox → worker → action → run-history flow passes.
- Authentication failures and invalid requests are rejected.
- Workspace and role boundaries are verified with separate test identities.
- Retries and repeated invocations do not duplicate actions or silently accept changed action payloads.
- Failure and terminal-retry behavior is observable in run history.
- No production project, production data, or production secrets were involved.

A staging pass is not a production launch. Production activation requires its own review, authorization, monitoring, secret-rotation, backup, and rollback plan.


## Exception resolution migration

`202612280003_exception_resolution.sql` adds editable exception owner labels, resolution notes, and authenticated resolver/timestamp metadata. Validate with `supabase test db`; the migration has not been applied to hosted Supabase. A resolution note is required when an exception enters `resolved`, and reopening clears the active resolution context.


## Unified operational activity validation

Apply the migration in the disposable local Supabase stack and run `supabase test db`. The `202612280004_operational_activity.test.sql` suite checks task, exception, and account capture, actor attribution, no-op suppression, workspace visibility, and direct-write denial. The dashboard reads `operational_activity` and remains explicit when the migration is unavailable. Do not apply this migration to hosted Supabase as part of the repository change.
