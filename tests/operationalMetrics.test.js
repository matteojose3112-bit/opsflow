import test from "node:test";
import assert from "node:assert/strict";
import { getOperationalMetrics } from "../src/lib/metrics.ts";

const today = new Date(2026, 11, 28);
const tasks = [
  { id: "done", status: "done", dueDate: "2026-12-20" },
  { id: "late", status: "in_progress", dueDate: "2026-12-27" },
  { id: "open", status: "todo", dueDate: "2026-12-30" },
];
const exceptions = [
  { id: "open", status: "open", severity: "critical" },
  { id: "investigating", status: "investigating", severity: "high" },
  { id: "resolved", status: "resolved", severity: "low" },
];
const accounts = [
  { id: "healthy", health: "healthy" },
  { id: "risk", health: "at_risk" },
  { id: "critical", health: "critical" },
];

test("operational metrics use current records and explicit denominators", () => {
  assert.deepEqual(getOperationalMetrics(tasks, exceptions, accounts, today), {
    completedTasks: 1, totalTasks: 3, taskCompletionRate: 33, activeTasks: 2, overdueTasks: 1,
    openExceptions: 2, criticalExceptions: 1, totalExceptions: 3, accountsNeedingAttention: 2, totalAccounts: 3,
  });
});

test("empty workspace metrics avoid fabricated percentages", () => {
  const result = getOperationalMetrics([], [], [], today);
  assert.equal(result.taskCompletionRate, null);
  assert.equal(result.overdueTasks, 0);
  assert.equal(result.openExceptions, 0);
  assert.equal(result.accountsNeedingAttention, 0);
});
