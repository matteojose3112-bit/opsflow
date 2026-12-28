import test from "node:test";
import assert from "node:assert/strict";
import { getOperationalMetrics, getOperationalReport } from "../src/lib/metrics.ts";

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

const activity = [
  { id: "a1", entityType: "task", entityId: "t1", entityName: "Task", action: "created", changedFields: {}, createdAt: "2026-12-28T10:00:00.000Z" },
  { id: "a2", entityType: "task", entityId: "t1", entityName: "Task", action: "updated", changedFields: {}, createdAt: "2026-12-20T10:00:00.000Z" },
  { id: "a3", entityType: "exception", entityId: "e1", entityName: "Issue", action: "created", changedFields: {}, createdAt: "2026-12-01T10:00:00.000Z" },
  { id: "a4", entityType: "account", entityId: "c1", entityName: "Client", action: "deleted", changedFields: {}, createdAt: "invalid" },
];

test("operational report compares rolling 30-day activity with the prior period", () => {
  const report = getOperationalReport(activity, new Date("2026-12-28T12:00:00.000Z"));
  assert.equal(report.current30Days, 2);
  assert.equal(report.previous30Days, 1);
  assert.equal(report.changeCount, 1);
  assert.equal(report.changePercent, 100);
  assert.deepEqual(report.entityBreakdown, { task: 2, exception: 0, account: 0 });
  assert.deepEqual(report.actionBreakdown, { created: 1, updated: 1, deleted: 0 });
  assert.equal(report.weeklyActivity.length, 4);
});

test("operational report avoids fabricated percentage without a prior baseline", () => {
  const report = getOperationalReport([], new Date("2026-12-28T12:00:00.000Z"));
  assert.equal(report.current30Days, 0);
  assert.equal(report.previous30Days, 0);
  assert.equal(report.changePercent, null);
  assert.equal(report.weeklyActivity.reduce((sum, week) => sum + week.total, 0), 0);
});
