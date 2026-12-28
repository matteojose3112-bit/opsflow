import test from "node:test";
import assert from "node:assert/strict";
import { filterTasksByDueDate } from "../src/lib/metrics.ts";

const today = new Date(2026, 11, 28);
const tasks = [
  { id: "overdue", dueDate: "2026-12-27", status: "todo" },
  { id: "today", dueDate: "2026-12-28", status: "in_progress" },
  { id: "tomorrow", dueDate: "2026-12-29", status: "todo" },
  { id: "week", dueDate: "2027-01-04", status: "blocked" },
  { id: "later", dueDate: "2027-01-05", status: "todo" },
  { id: "completed", dueDate: "2026-12-20", status: "done" },
];

test("due-date filters return active overdue tasks only", () => {
  assert.deepEqual(filterTasksByDueDate(tasks, "overdue", today).map((task) => task.id), ["overdue"]);
});

test("due-today filter excludes completed tasks", () => {
  assert.deepEqual(filterTasksByDueDate(tasks, "today", today).map((task) => task.id), ["today"]);
});

test("next-seven-days includes today through the seventh calendar day", () => {
  assert.deepEqual(filterTasksByDueDate(tasks, "next7", today).map((task) => task.id), ["today", "tomorrow", "week"]);
});

test("all filter preserves the original task collection including completed tasks", () => {
  assert.equal(filterTasksByDueDate(tasks, "all", today), tasks);
});
