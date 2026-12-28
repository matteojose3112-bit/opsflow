import assert from "node:assert/strict";

const workerUrl = process.env.AUTOMATION_WORKER_URL ??
  "http://127.0.0.1:54321/functions/v1/automation-worker";
const workerSecret = process.env.AUTOMATION_WORKER_SECRET;

if (!workerSecret) {
  console.error("Set AUTOMATION_WORKER_SECRET before running the event-type integration check.");
  process.exit(1);
}

async function invoke() {
  return fetch(workerUrl, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-automation-worker-secret": workerSecret,
    },
    body: JSON.stringify({ batch_size: 10 }),
    signal: AbortSignal.timeout(15_000),
  });
}

const firstResponse = await invoke();
assert.equal(firstResponse.status, 200, "event-type worker invocation must return HTTP 200");
const first = await firstResponse.json();
assert.equal(first.claimed, 3, "the fixture must create exactly three supported event types");
assert.equal(first.processed, 3, "all exception/account events must be processed");
assert.equal(first.failed, 0, "exception/account event processing must not fail");

const secondResponse = await invoke();
assert.equal(secondResponse.status, 200, "repeat event-type invocation must return HTTP 200");
const second = await secondResponse.json();
assert.equal(second.claimed, 0, "completed exception/account events must not be claimed again");
assert.equal(second.processed, 0, "repeat invocation must not repeat event-type actions");
assert.equal(second.failed, 0, "repeat invocation must not fail");

console.log("Automation exception/account worker integration passed.");
console.log(`First invocation: claimed=${first.claimed}, processed=${first.processed}, failed=${first.failed}`);
console.log("Second invocation: claimed=0, processed=0, failed=0");
