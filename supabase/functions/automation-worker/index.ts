import { matchesConditions, parseWorkerRequestBody, safeWorkerDiagnostic, safeWorkerError, validateAction } from "../_shared/automation.js";

const MAX_ATTEMPTS = 5;
const LEASE_SECONDS = 120;

type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };
type AutomationEvent = {
  workspace_id: string;
  id: string;
  lease_token: string;
  event_type: string;
  payload: Record<string, JsonValue>;
  attempt_count: number;
};
type AutomationRule = {
  id: string;
  workspace_id: string;
  trigger_type: string;
  conditions: Record<string, JsonValue>;
  actions: unknown[];
};
type RunStatus = "running" | "skipped" | "succeeded" | "failed";

function jsonResponse(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function sameSecret(left: string, right: string): boolean {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index += 1) difference |= a[index] ^ b[index];
  return difference === 0;
}

function createSupabaseClient(baseUrl: string, serviceKey: string) {
  const root = baseUrl.replace(/\/$/, "");
  async function request(path: string, init: RequestInit = {}): Promise<any> {
    const response = await fetch(`${root}/rest/v1/${path}`, {
      ...init,
      headers: {
        apikey: serviceKey,
        authorization: `Bearer ${serviceKey}`,
        "content-type": "application/json",
        ...(init.headers ?? {}),
      },
    });
    const body = await response.text();
    if (!response.ok) throw new Error(`Supabase request failed (${response.status}): ${body.slice(0, 300)}`);
    return body ? JSON.parse(body) : null;
  }
  return {
    rpc: (name: string, args: Record<string, unknown>) => request(`rpc/${name}`, { method: "POST", body: JSON.stringify(args) }),
    async rulesFor(event: AutomationEvent): Promise<AutomationRule[]> {
      const query = new URLSearchParams({
        workspace_id: `eq.${event.workspace_id}`,
        trigger_type: `eq.${event.event_type}`,
        enabled: "eq.true",
        select: "id,workspace_id,trigger_type,conditions,actions",
      });
      return request(`automation_rules?${query.toString()}`);
    },
    async saveRun(
      event: AutomationEvent,
      rule: AutomationRule,
      idempotencyKey: string,
      status: RunStatus,
      attemptCount: number,
      result: Record<string, unknown> = {},
      errorMessage: string | null = null,
    ): Promise<void> {
      const query = new URLSearchParams({ on_conflict: "workspace_id,idempotency_key" });
      return request(`automation_runs?${query.toString()}`, {
        method: "POST",
        headers: { prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({
          workspace_id: event.workspace_id,
          rule_id: rule.id,
          event_id: event.id,
          idempotency_key: idempotencyKey,
          status,
          attempt_count: attemptCount,
          started_at: status === "running" ? new Date().toISOString() : undefined,
          finished_at: status === "running" ? null : new Date().toISOString(),
          error_message: errorMessage,
          result,
        }),
      });
    },
  };
}

async function processEvent(client: ReturnType<typeof createSupabaseClient>, event: AutomationEvent): Promise<void> {
  const rules = await client.rulesFor(event);
  for (const rule of rules) {
    const runKey = `${event.id}:${rule.id}`;
    const matches = matchesConditions(event.event_type, rule.conditions ?? {}, event.payload ?? {});
    if (!matches) {
      await client.saveRun(event, rule, runKey, "skipped", event.attempt_count, { reason: "conditions_not_met" });
      continue;
    }

    await client.saveRun(event, rule, runKey, "running", event.attempt_count);
    const results = [];
    try {
      if (!Array.isArray(rule.actions) || rule.actions.length < 1 || rule.actions.length > 10) {
        throw new Error("Rule action list is invalid.");
      }
      for (let index = 0; index < rule.actions.length; index += 1) {
        const action = validateAction(rule.actions[index]);
        const result = await client.rpc("execute_automation_action", {
          p_workspace_id: event.workspace_id,
          p_event_id: event.id,
          p_lease_token: event.lease_token,
          p_rule_id: rule.id,
          p_action_index: index,
          p_action: action,
        });
        results.push(result);
      }
      await client.saveRun(event, rule, runKey, "succeeded", event.attempt_count, { actions: results });
    } catch (error) {
      await client.saveRun(event, rule, runKey, "failed", event.attempt_count, { actions: results }, safeWorkerError(error));
      throw error;
    }
  }
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return jsonResponse(405, { error: "Method not allowed." });

  const workerSecret = Deno.env.get("AUTOMATION_WORKER_SECRET") ?? "";
  const suppliedSecret = request.headers.get("x-automation-worker-secret") ?? "";
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!workerSecret) {
    console.error("Automation worker secret is not configured.");
    return jsonResponse(503, { error: "Automation worker is not configured." });
  }
  if (!sameSecret(suppliedSecret, workerSecret)) return jsonResponse(401, { error: "Unauthorized." });
  if (!supabaseUrl || !serviceKey) {
    console.error("Automation worker is missing required Supabase configuration.", {
      supabaseUrlConfigured: Boolean(supabaseUrl),
      serviceRoleKeyConfigured: Boolean(serviceKey),
    });
    return jsonResponse(503, { error: "Automation worker is not configured." });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse(400, { error: "Invalid request body." });
  }
  const parsedBody = parseWorkerRequestBody(body);
  if (!parsedBody.ok) {
    return jsonResponse(400, { error: "Body must be an object containing only batch_size (an integer from 1 to 25)." });
  }
  const batchSize = parsedBody.batchSize;

  const client = createSupabaseClient(supabaseUrl, serviceKey);
  let events: AutomationEvent[];
  try {
    events = await client.rpc("claim_automation_events", {
      p_batch_size: batchSize,
      p_lease_seconds: LEASE_SECONDS,
      p_max_attempts: MAX_ATTEMPTS,
    });
  } catch (error) {
    console.error("Automation event claim failed", { diagnostic: safeWorkerDiagnostic(error) });
    return jsonResponse(502, { error: "Automation storage request failed." });
  }

  let processed = 0;
  let failed = 0;
  for (const event of events ?? []) {
    try {
      await processEvent(client, event);
      const completed = await client.rpc("complete_automation_event", {
        p_workspace_id: event.workspace_id,
        p_event_id: event.id,
        p_lease_token: event.lease_token,
      });
      if (completed !== true) throw new Error("Event lease was lost before completion.");
      processed += 1;
    } catch (error) {
      console.error("Automation event processing failed", { eventId: event.id, workspaceId: event.workspace_id, diagnostic: safeWorkerDiagnostic(error) });
      failed += 1;
      try {
        await client.rpc("fail_automation_event", {
          p_workspace_id: event.workspace_id,
          p_event_id: event.id,
          p_lease_token: event.lease_token,
          p_error: safeWorkerError(error),
          p_retry_seconds: Math.min(3600, 30 * 2 ** Math.max(0, event.attempt_count - 1)),
          p_max_attempts: MAX_ATTEMPTS,
        });
      } catch {
        // The lease expiry allows another invocation to recover this event.
      }
    }
  }

  return jsonResponse(200, { claimed: events?.length ?? 0, processed, failed });
});
