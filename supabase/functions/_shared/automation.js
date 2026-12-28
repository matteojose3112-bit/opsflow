const EVENT_FIELDS = {
  "task.status_changed": ["previous_status", "new_status", "title"],
  "exception.created": ["severity", "status", "title"],
  "exception.status_changed": ["previous_status", "new_status", "severity", "title"],
  "account.health_changed": ["previous_health", "new_health", "name"],
};

const ACTION_FIELDS = {
  create_task: ["type", "title", "description", "status", "priority", "owner", "due_date"],
  create_exception: ["type", "title", "description", "severity", "status", "owner", "due_date", "task_id"],
};

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function matchesConditions(eventType, conditions, payload) {
  if (!Object.hasOwn(EVENT_FIELDS, eventType) || !isRecord(conditions) || !isRecord(payload)) {
    return false;
  }
  const allowed = EVENT_FIELDS[eventType];
  for (const [key, expected] of Object.entries(conditions)) {
    if (!allowed.includes(key) || !Object.hasOwn(payload, key) ||
        (expected !== null && !["string", "number", "boolean"].includes(typeof expected)) ||
        payload[key] !== expected) {
      return false;
    }
  }
  return true;
}

function isValidCalendarDate(value) {
  if (typeof value !== "string" || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const date = new Date(0);\n  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
}

export function validateAction(action) {
  if (!isRecord(action) || typeof action.type !== "string" || !Object.hasOwn(ACTION_FIELDS, action.type)) {
    throw new TypeError("Unsupported automation action.");
  }
  const allowed = ACTION_FIELDS[action.type];
  if (Object.keys(action).some((key) => !allowed.includes(key))) {
    throw new TypeError("Automation action contains an unsupported field.");
  }
  if (typeof action.title !== "string" || action.title.trim().length < 1 || action.title.length > 240) {
    throw new TypeError("Action title must contain 1 to 240 characters.");
  }
  if (action.description !== undefined && (typeof action.description !== "string" || action.description.length > 2000)) {
    throw new TypeError("Action description must be a string of at most 2000 characters.");
  }
  if (action.owner !== undefined && (typeof action.owner !== "string" || action.owner.trim().length < 1 || action.owner.length > 120)) {
    throw new TypeError("Action owner must contain 1 to 120 characters.");
  }
  if (action.due_date !== undefined && !isValidCalendarDate(action.due_date)) {
    throw new TypeError("Action due_date must be a real calendar date in YYYY-MM-DD format.");
  }
  if (action.type === "create_task") {
    if (action.status !== undefined && !["todo", "in_progress", "blocked", "done"].includes(action.status)) {
      throw new TypeError("Unsupported task status.");
    }
    if (action.priority !== undefined && !["low", "medium", "high", "urgent"].includes(action.priority)) {
      throw new TypeError("Unsupported task priority.");
    }
  } else {
    if (action.severity !== undefined && !["low", "medium", "high", "critical"].includes(action.severity)) {
      throw new TypeError("Unsupported exception severity.");
    }
    if (action.status !== undefined && !["open", "investigating", "resolved"].includes(action.status)) {
      throw new TypeError("Unsupported exception status.");
    }
    if (action.task_id !== undefined && (typeof action.task_id !== "string" || action.task_id.length > 120)) {
      throw new TypeError("Exception task_id must be a string of at most 120 characters.");
    }
  }
  return { ...action, title: action.title.trim() };
}


export function parseWorkerRequestBody(value) {
  if (!isRecord(value) || Object.keys(value).some((key) => key !== "batch_size")) {
    return { ok: false, batchSize: 10 };
  }
  if (!Object.hasOwn(value, "batch_size")) return { ok: true, batchSize: 10 };
  if (!Number.isInteger(value.batch_size) || value.batch_size < 1 || value.batch_size > 25) {
    return { ok: false, batchSize: 10 };
  }
  return { ok: true, batchSize: value.batch_size };
}

export function safeWorkerError(_error) {
  // Provider/database error bodies can contain internal details. Keep them out
  // of workspace-visible run history and HTTP responses.
  return "Automation execution failed. Ask an administrator to inspect worker diagnostics.";
}

export function safeWorkerDiagnostic(error) {
  if (!(error instanceof Error)) return "UnknownError";
  const response = error.message.match(/^Supabase request failed \((\d{3})\):/);
  if (response) return `Supabase request failed (HTTP ${response[1]}).`;
  if (error instanceof TypeError) return "Worker request or validation type error.";
  return error.name || "Error";
}
