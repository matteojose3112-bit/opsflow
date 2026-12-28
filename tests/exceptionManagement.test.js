import test from "node:test";
import assert from "node:assert/strict";
import { filterAndSortExceptions, getExceptionAgeDays } from "../src/lib/metrics.ts";

const exceptions = [
  { id: "low-old", title: "Routine follow-up", description: "Review", owner: "Mina", severity: "low", status: "open", createdAt: "2026-12-20T12:00:00Z" },
  { id: "high-new", title: "Payment delay", description: "Invoice pending", owner: "Luis", severity: "high", status: "investigating", createdAt: "2026-12-27T12:00:00Z" },
  { id: "critical-old", title: "Service outage", description: "Customer blocked", owner: "Mina", severity: "critical", status: "open", createdAt: "2026-12-21T12:00:00Z" },
  { id: "high-old", title: "Data mismatch", description: "Reconcile records", owner: "Ava", severity: "high", status: "resolved", createdAt: "2026-12-22T12:00:00Z" },
];

test("exception queue sorts by severity then oldest creation date", () => {
  assert.deepEqual(filterAndSortExceptions(exceptions).map(item => item.id), ["critical-old", "high-old", "high-new", "low-old"]);
});

test("exception filters compose status, severity, and text search", () => {
  assert.deepEqual(filterAndSortExceptions(exceptions, "open", "high").map(item => item.id), []);
  assert.deepEqual(filterAndSortExceptions(exceptions, "all", "high", "invoice").map(item => item.id), ["high-new"]);
  assert.deepEqual(filterAndSortExceptions(exceptions, "resolved").map(item => item.id), ["high-old"]);
});

test("exception age is calendar-day based and never negative", () => {
  assert.equal(getExceptionAgeDays("2026-12-20T12:00:00Z", new Date(2026, 11, 28)), 8);
  assert.equal(getExceptionAgeDays("2026-12-29T12:00:00Z", new Date(2026, 11, 28)), 0);
});

test("invalid creation timestamps do not break the exception queue", () => {
  assert.equal(getExceptionAgeDays("not-a-date", new Date(2026, 11, 28)), 0);
});
