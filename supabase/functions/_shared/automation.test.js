import {
  matchesConditions,
  parseWorkerRequestBody,
  safeWorkerDiagnostic,
  safeWorkerError,
  validateAction,
} from "./automation.js";

Deno.test("worker request body defaults to a batch of ten", () => {
  if (JSON.stringify(parseWorkerRequestBody({})) !== JSON.stringify({ ok: true, batchSize: 10 })) {
    throw new Error("Expected the default batch size.");
  }
});

Deno.test("worker request body accepts only bounded integer batch sizes", () => {
  for (const batchSize of [1, 10, 25]) {
    const result = parseWorkerRequestBody({ batch_size: batchSize });
    if (!result.ok || result.batchSize !== batchSize) throw new Error("Expected valid batch size.");
  }
  for (const body of [null, [], "10", { batch_size: 0 }, { batch_size: 26 }, { batch_size: 1.5 }, { batch_size: "10" }, { batch_size: 10, debug: true }]) {
    if (parseWorkerRequestBody(body).ok) throw new Error("Expected invalid worker request body.");
  }
});

Deno.test("worker error messages never expose provider response details", () => {
  const message = safeWorkerError(new Error("Supabase request failed (500): private row data"));
  if (message.includes("private row data") || !message.includes("worker diagnostics")) {
    throw new Error("Worker error message was not safely redacted.");
  }
  const diagnostic = safeWorkerDiagnostic(new Error("Supabase request failed (500): private row data"));
  if (diagnostic !== "Supabase request failed (HTTP 500).") throw new Error("Diagnostic exposed provider details.");
});

Deno.test("conditions require allowlisted scalar event fields and exact matches", () => {
  const payload = { previous_status: "todo", new_status: "blocked", title: "Review" };
  if (!matchesConditions("task.status_changed", { new_status: "blocked" }, payload)) throw new Error("Expected exact match.");
  if (matchesConditions("task.status_changed", { owner: "Alex" }, payload)) throw new Error("Unexpected field accepted.");
  if (matchesConditions("task.status_changed", { new_status: ["blocked"] }, payload)) throw new Error("Array condition accepted.");
  if (matchesConditions("unknown.event", {}, payload)) throw new Error("Unknown event accepted.");
});

Deno.test("actions reject unknown fields and unsupported values", () => {
  const valid = validateAction({ type: "create_task", title: "  Follow up  ", priority: "high" });
  if (valid.title !== "Follow up") throw new Error("Expected title normalization.");
  for (const action of [
    { type: "create_task", title: "Follow up", script: "DROP TABLE tasks" },
    { type: "create_task", title: "Follow up", priority: "critical" },
    { type: "create_exception", title: "Investigate", severity: "urgent" },
    { type: "send_email", title: "Unsupported" },
    { type: "create_task", title: " " },
  ]) {
    let rejected = false;
    try { validateAction(action); } catch { rejected = true; }
    if (!rejected) throw new Error("Invalid action was accepted.");
  }
});
