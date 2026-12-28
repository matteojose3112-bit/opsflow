import assert from "node:assert/strict";

const workerUrl = process.env.AUTOMATION_WORKER_URL ??
  "http://127.0.0.1:54321/functions/v1/automation-worker";
const workerSecret = process.env.AUTOMATION_WORKER_SECRET;

if (!workerSecret) {
  console.error("Set AUTOMATION_WORKER_SECRET before running the retry integration check.");
  process.exit(1);
}

const response = await fetch(workerUrl, {
  method: "POST",
  headers: {
    "content-type": "application/json",
    "x-automation-worker-secret": workerSecret,
  },
  body: JSON.stringify({ batch_size: 10 }),
  signal: AbortSignal.timeout(15_000),
});

assert.equal(response.status, 200, "authorized retry invocation must return HTTP 200");
const result = await response.json();
assert.equal(result.claimed, 1, "the isolated retry fixture must contain exactly one claimable event");
assert.equal(result.processed, 0, "the deliberately unsupported action must not be reported as processed");
assert.equal(result.failed, 1, "the deliberately unsupported action must be recorded as a failed attempt");

console.log("Automation worker controlled-failure invocation passed.");
console.log(`claimed=${result.claimed}, processed=${result.processed}, failed=${result.failed}`);
