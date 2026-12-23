import test from "node:test";
import assert from "node:assert/strict";
import { matchesConditions, validateAction } from "../supabase/functions/_shared/automation.js";

test("conditions match only allowlisted event fields and exact values", () => {
  const payload = { previous_status: "todo", new_status: "blocked", title: "Review" };
  assert.equal(matchesConditions("task.status_changed", { new_status: "blocked" }, payload), true);
  assert.equal(matchesConditions("task.status_changed", { new_status: "done" }, payload), false);
  assert.equal(matchesConditions("task.status_changed", { workspace_id: "other" }, payload), false);
  assert.equal(matchesConditions("unknown.event", {}, payload), false);
});

test("empty conditions match a supported event", () => {
  assert.equal(matchesConditions("exception.created", {}, { severity: "high" }), true);
});

test("valid task actions are normalized", () => {
  assert.deepEqual(validateAction({ type: "create_task", title: "  Follow up  ", priority: "high" }), {
    type: "create_task", title: "Follow up", priority: "high",
  });
});

test("valid exception actions are accepted", () => {
  assert.equal(validateAction({ type: "create_exception", title: "Escalate", severity: "critical" }).severity, "critical");
});

test("unknown action types and fields are rejected", () => {
  assert.throws(() => validateAction({ type: "run_sql", title: "No" }), /Unsupported automation action/);
  assert.throws(() => validateAction({ type: "create_task", title: "No", url: "https://example.com" }), /unsupported field/);
});

test("invalid enum values and oversized descriptions are rejected", () => {
  assert.throws(() => validateAction({ type: "create_task", title: "Task", status: "deleted" }), /task status/);
  assert.throws(() => validateAction({ type: "create_exception", title: "Issue", severity: "fatal" }), /severity/);
  assert.throws(() => validateAction({ type: "create_task", title: "Task", description: "x".repeat(2001) }), /description/);
});

test("invalid dates and blank titles are rejected", () => {
  assert.throws(() => validateAction({ type: "create_task", title: " " }), /title/);
  assert.throws(() => validateAction({ type: "create_task", title: "Task", due_date: "tomorrow" }), /YYYY-MM-DD/);
});
