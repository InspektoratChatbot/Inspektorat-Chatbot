type LogLevel = "info" | "warn" | "error";

const SENSITIVE_KEYS = new Set([
  "password",
  "secret",
  "token",
  "apikey",
  "api_key",
  "gemini_api_key",
  "authorization",
  "cookie",
  "session",
  "session_secret",
]);

function redactValue(key: string, value: unknown): unknown {
  const normalizedKey = key.toLowerCase();
  if (SENSITIVE_KEYS.has(normalizedKey)) {
    return "[REDACTED]";
  }
  if (typeof value === "string") {
    // Redact anything resembling an API key or Bearer token
    if (/AIza[0-9A-Za-z_-]{20,}/.test(value) || /^Bearer\s+/i.test(value)) {
      return "[REDACTED_SECRET]";
    }
    if (value.length > 300) {
      return `${value.slice(0, 120)}...[truncated]`;
    }
  }
  if (Array.isArray(value)) {
    return value.slice(0, 10).map((item) => redactObject(item));
  }
  if (value && typeof value === "object") {
    return redactObject(value as Record<string, unknown>);
  }
  return value;
}

function redactObject(input: unknown): unknown {
  if (!input || typeof input !== "object") {
    return input;
  }
  const output: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
    output[key] = redactValue(key, val);
  }
  return output;
}

function writeLog(
  level: LogLevel,
  event: string,
  meta?: Record<string, unknown>
): void {
  const payload = {
    timestamp: new Date().toISOString(),
    level,
    event,
    ...(meta ? { meta: redactObject(meta) } : {}),
  };

  const line = JSON.stringify(payload);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.info(line);
  }
}

export const logger = {
  info: (event: string, meta?: Record<string, unknown>) =>
    writeLog("info", event, meta),
  warn: (event: string, meta?: Record<string, unknown>) =>
    writeLog("warn", event, meta),
  error: (event: string, meta?: Record<string, unknown>) =>
    writeLog("error", event, meta),
};
