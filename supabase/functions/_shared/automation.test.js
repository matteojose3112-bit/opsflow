import assert from "node:assert/strict";
import test from "node:test";
import {
  matchesConditions,
  parseWorkerRequestBody,
  safeWorkerDiagnostic,
  safeWorkerError,
  validateAction,
} from "./automation.js";

test("worker request body defaults to a batch of ten", () => {
  assert.deepEqual(parseWorkerRequestBody({}), { ok: true, batchSize: 10 });
});

test("worker request body accepts only bounded integer batch sizes", () => {
  for (const batchSize of [1, 10, 25]) {
    assert.deepEqual(parseWorkerRequestBody({ batch_size: batchSize }), { ok: true, batchSize });
  }
  for (const body of [null, [], "10", { batch_size: 0 }, { batch_size: 26 }, { batch_size: 1.5 }, { batch_size: "10" }, { batch_size: 10, debug: true }]) {
    assert.equal(parseWorkerRequestBody(body).ok, false);
  }
});

test("worker errors and diagnostics redact provider response details", () => {
  const error = new Error("Supabase request failed (500): private row data");
  assert.doesNotMatch(safeWorkerError(error), /private row data/);
  assert.equal(safeWorkerDiagnostic(error), "Supabase request failed (HTTP 500).");
});

test("conditions require allowlisted scalar event fields and exact matches", () => {
  const payload = { previous_status: "todo", new_status: "blocked", title: "Review" };
  assert.equal(matchesConditions("task.status_changed", { new_status: "blocked" }, payload), true);
  assert.equal(matchesConditions("task.status_changed", { owner: "Alex" }, payload), false);
  assert.equal(matchesConditions("task.status_changed", { new_status: ["blocked"] }, payload), false);
  assert.equal(matchesConditions("unknown.event", {}, payload), false);
});

test("action due dates must be real calendar dates", () => {
  for (const dueDate of ["0001-01-01", "0099-12-31", "2024-02-29", "2026-12-28"]) {
    assert.equal(validateAction({ type: "create_task", title: "Follow up", due_date: dueDate }).due_date, dueDate);
  }
  for (const dueDate of ["2025-02-29", "2026-04-31", "2026-13-01", "0000-01-01", "2026-2-01"]) {
    assert.throws(() => validateAction({ type: "create_task", title: "Follow up", due_date: dueDate }));
  }
});

test("actions reject unknown fields and unsupported values", () => {
  assert.equal(validateAction({ type: "create_task", title: "  Follow up  ", priority: "high" }).title, "Follow up");
  for (const action of [
    { type: "create_task", title: "Follow up", script: "DROP TABLE tasks" },
    { type: "create_task", title: "Follow up", priority: "critical" },
    { type: "create_exception", title: "Investigate", severity: "urgent" },
    { type: "send_email", title: "Unsupported" },
    { type: "create_task", title: " " },
  ]) {
    assert.throws(() => validateAction(action));
  }
});
