import assert from "node:assert/strict";

const workerUrl = process.env.AUTOMATION_WORKER_URL ??
  "http://127.0.0.1:54321/functions/v1/automation-worker";
const workerSecret = process.env.AUTOMATION_WORKER_SECRET;

if (!workerSecret) {
  console.error("Set AUTOMATION_WORKER_SECRET in your local shell before running this check.");
  process.exit(1);
}

async function invoke({ method = "POST", secret = workerSecret, body } = {}) {
  const headers = {};
  if (secret !== null) headers["x-automation-worker-secret"] = secret;
  if (body !== undefined) headers["content-type"] = "application/json";
  return fetch(workerUrl, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
}

const unauthorized = await invoke({ secret: null, body: {} });
assert.equal(unauthorized.status, 401, "requests without the worker secret must be rejected");

const wrongSecret = await invoke({ secret: "invalid-local-test-secret", body: {} });
assert.equal(wrongSecret.status, 401, "requests with the wrong worker secret must be rejected");

const wrongMethod = await invoke({ method: "GET" });
assert.equal(wrongMethod.status, 405, "non-POST requests must be rejected");

for (const body of [{ batch_size: 0 }, { batch_size: 26 }, { batch_size: 1.5 }, { batch_size: 10, debug: true }]) {
  const invalid = await invoke({ body });
  assert.equal(invalid.status, 400, `invalid body must be rejected: ${JSON.stringify(body)}`);
}

const firstResponse = await invoke({ body: { batch_size: 10 } });
if (firstResponse.status !== 200) {
  const details = await firstResponse.text();
  assert.equal(firstResponse.status, 200, `authorized worker invocation must succeed; received HTTP ${firstResponse.status}: ${details}`);
}
const first = await firstResponse.json();
assert.equal(first.claimed, 1, "prepare exactly one pending event and no unrelated queue work");
assert.equal(first.processed, 1, "the single prepared event must be processed exactly once");
assert.equal(first.failed, 0, "the prepared event must not fail");

const secondResponse = await invoke({ body: { batch_size: 10 } });
assert.equal(secondResponse.status, 200, "repeat invocation must succeed");
const second = await secondResponse.json();
assert.equal(second.claimed, 0, "a completed event must not be claimed again");
assert.equal(second.processed, 0, "repeat invocation must not process the completed event");
assert.equal(second.failed, 0, "repeat invocation must not fail");

console.log("Automation worker HTTP smoke test passed.");
console.log(`First invocation: claimed=${first.claimed}, processed=${first.processed}, failed=${first.failed}`);
console.log("Second invocation: claimed=0, processed=0, failed=0");
