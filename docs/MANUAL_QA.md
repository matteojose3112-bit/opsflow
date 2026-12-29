# OpsFlow Manual QA Checklist

**Status:** Prepared; manual execution not yet recorded  
**Last reviewed:** 2026-12-29  
**Scope:** Public portfolio deployment, browser interactions, and separately authorized hosted-staging validation.

This checklist is a test plan, not evidence that the checks have passed. Record the actual date, browser/version, operating system, viewport, identity/role, result, and evidence for each executed section. Use synthetic data and dedicated test identities only. Do not enter real customer or confidential business information.

## Safety and environment boundaries

- [ ] Confirm whether the test is against a local disposable Supabase stack or an explicitly approved staging project.
- [ ] Do not run schema changes, apply migrations, deploy Edge Functions, configure secrets, or enable a scheduler as part of this checklist without separate explicit authorization.
- [ ] Never use a production service-role key in the browser or local notes.
- [ ] Keep the hosted portfolio MVP distinct from a production-validated multi-tenant system.
- [ ] Record the commit SHA and deployment URL used for the browser pass.

## 1. Initial load and navigation

- [ ] Open the deployed application and record the load result; distinguish an auth/session issue from a failed page load.
- [ ] Confirm the sign-in screen, workspace shell, and main navigation render without uncaught console errors.
- [ ] Confirm the skip-to-content link appears on keyboard focus and moves focus to the main content.
- [ ] Confirm the active navigation item exposes the correct current-page state.
- [ ] Confirm reduced-motion preferences suppress animated scrolling and decorative transitions.
- [ ] Check desktop, tablet, and mobile widths for clipped content and horizontal overflow.
- [ ] Check browser zoom at 200%.

## 2. Authentication and workspace lifecycle

Use separate synthetic identities only where the environment has been explicitly prepared for them.

- [ ] Verify valid sign-in and sign-out behavior.
- [ ] Verify invalid credentials and expired sessions produce understandable, non-sensitive feedback.
- [ ] Verify anonymous users cannot read workspace records.
- [ ] Verify a user sees only their authorized workspace memberships.
- [ ] Verify workspace switching refreshes the visible data and does not leak records from the previous workspace.
- [ ] Verify behavior after membership removal or role changes, including stale browser sessions.
- [ ] Verify password recovery, email confirmation, session revocation, and cross-tab behavior if configured in the test environment.

## 3. Role and tenant-isolation checks

- [ ] Test owner, admin, member, viewer, and non-member identities against the documented role matrix.
- [ ] Confirm owner-only workspace ownership transfer works only through the explicit transfer flow.
- [ ] Confirm admins and members cannot change `workspaces.owner_id`, self-promote to owner, promote another user to owner, or remove/change the owner membership through generic updates.
- [ ] Confirm account, task, and exception reads/writes are scoped to the active workspace.
- [ ] Attempt cross-workspace reads and writes directly through the authorized test API and confirm Row Level Security denies them.
- [ ] Confirm unauthorized actions fail closed without exposing database or token details.
- [ ] Record each tested role, operation, expected result, and actual result.

## 4. Tasks, exceptions, and accounts

- [ ] Create, edit, filter, and complete a synthetic task; verify owner, priority, due date, and status display consistently.
- [ ] Verify overdue, due-today, and next-seven-day filters against controlled dates.
- [ ] Create and filter exceptions by severity/status/search; verify priority ordering and age display.
- [ ] Verify assignment and resolution-note controls match the current role permissions.
- [ ] Verify a resolution note is required when resolving an exception and resolver/time metadata is recorded when the relevant migration is present.
- [ ] Create and update synthetic account records; verify health labels and dashboard counts update from loaded records.
- [ ] Verify unavailable/failed account data is not presented as a misleading zero.
- [ ] Confirm the activity timeline records only actual events and does not fabricate pre-migration history.

## 5. Automation Center — local disposable stack first

- [ ] Follow [the automation validation runbook](./automation-validation.md) using a disposable local Supabase stack.
- [ ] Create an enabled rule for a supported event and allowlisted internal action.
- [ ] Confirm an operator can inspect and edit rule configuration before enabling it.
- [ ] Trigger a synthetic event and invoke the worker manually with a local one-run secret.
- [ ] Confirm one expected internal action is created and execution history is visible.
- [ ] Repeat the invocation and confirm idempotency prevents duplicate writes.
- [ ] Verify unsupported actions, malformed payloads, invalid secrets, retries, and failure history are handled safely.
- [ ] Confirm automation-created exceptions do not recursively enqueue the same event type.
- [ ] Do not treat local CI or local worker tests as hosted activation.

## 6. Keyboard and accessibility

- [ ] Complete the main task, exception, account, and navigation flows using keyboard only.
- [ ] Confirm logical focus order and visible focus indicators for links, buttons, selects, inputs, and textareas.
- [ ] Verify form labels, validation messages, headings, landmarks, and accessible names using the browser accessibility tree or a screen reader.
- [ ] Check rendered text/control contrast, not only source-level color values.
- [ ] Confirm information is not communicated by color alone.
- [ ] Confirm content reflows at narrow widths and 200% zoom without loss of functionality.

## 7. Hosted staging gates — only after separate approval

- [ ] Confirm the exact staging Supabase project and backup/recovery plan before any migration.
- [ ] Review pending audit/activity and exception-resolution migrations before applying them.
- [ ] Review the automation migration sequence and RLS policies before applying any automation migration.
- [ ] Deploy the worker only to the approved staging environment with a dedicated server-side secret.
- [ ] Manually verify worker authentication, idempotency, retry/failure handling, audit records, and workspace isolation.
- [ ] Do not configure a scheduler until manual staging invocations and recovery behavior have passed.
- [ ] Record migration identifiers, environment, test identities, and results without recording secrets.

## Test record

| Date | Commit / environment | Browser / viewport | Scope | Result | Evidence / notes |
| --- | --- | --- | --- | --- | --- |
| — | — | — | Manual QA | Not run | Checklist prepared; no manual result claimed. |

## Exit criteria

Manual QA is complete only when executed results and evidence are recorded. Hosted multi-identity authorization, account CRUD, activity/audit migration, exception-resolution migration, session security, and automation activation remain separate gates. OpsFlow must not be described as a production-validated multi-tenant system until those checks pass.
