interface RateLimitBucket {
  timestamps: number[];
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

const buckets = new Map<string, RateLimitBucket>();

// Clean up stale entries periodically to bound memory usage in long-lived instances
let lastCleanupAt = Date.now();
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;

function cleanupBuckets(now: number, maxWindowMs: number): void {
  if (now - lastCleanupAt < CLEANUP_INTERVAL_MS) {
    return;
  }
  lastCleanupAt = now;
  for (const [key, bucket] of buckets.entries()) {
    const active = bucket.timestamps.filter((ts) => now - ts < maxWindowMs);
    if (active.length === 0) {
      buckets.delete(key);
    } else {
      bucket.timestamps = active;
    }
  }
}

export function checkRateLimit(
  identifier: string,
  limit = 20,
  windowMs = 60_000
): RateLimitResult {
  const now = Date.now();
  cleanupBuckets(now, windowMs);

  const existing = buckets.get(identifier) ?? { timestamps: [] };
  const activeTimestamps = existing.timestamps.filter(
    (ts) => now - ts < windowMs
  );

  if (activeTimestamps.length >= limit) {
    const oldestActive = activeTimestamps[0];
    const retryAfterMs = Math.max(1000, windowMs - (now - oldestActive));
    buckets.set(identifier, { timestamps: activeTimestamps });
    return {
      allowed: false,
      limit,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  activeTimestamps.push(now);
  buckets.set(identifier, { timestamps: activeTimestamps });

  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - activeTimestamps.length),
    retryAfterSeconds: 0,
  };
}

export function extractClientIdentifier(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const firstIp = forwarded.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "anonymous-local";
}

export function resetRateLimitStore(): void {
  buckets.clear();
}
