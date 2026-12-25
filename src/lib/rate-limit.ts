import { NextRequest } from "next/server";
import { SERVER_CONFIG } from "./config";

interface RateBucket {
  timestamps: number[];
}

const WINDOW_MS = 60_000;
const buckets = new Map<string, RateBucket>();

// Periodically prune stale buckets to prevent unbounded memory growth
let lastCleanup = Date.now();
function cleanupBuckets(now: number) {
  if (now - lastCleanup < 120_000) return;
  lastCleanup = now;
  for (const [key, bucket] of buckets.entries()) {
    const active = bucket.timestamps.filter((t) => now - t < WINDOW_MS);
    if (active.length === 0) {
      buckets.delete(key);
    } else {
      bucket.timestamps = active;
    }
  }
}

export function getClientIdentifier(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim() || "unknown";
  }
  return request.headers.get("x-real-ip") ?? "local-client";
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
}

export function checkRateLimit(
  request: NextRequest,
  bucketPrefix = "global"
): RateLimitResult {
  const now = Date.now();
  cleanupBuckets(now);

  const limit = SERVER_CONFIG.rateLimitPerMinute;
  const key = `${bucketPrefix}:${getClientIdentifier(request)}`;
  const existing = buckets.get(key) ?? { timestamps: [] };
  const recent = existing.timestamps.filter((t) => now - t < WINDOW_MS);

  if (recent.length >= limit) {
    const oldest = recent[0] ?? now;
    return {
      allowed: false,
      limit,
      remaining: 0,
      resetAt: Math.ceil((oldest + WINDOW_MS) / 1000),
    };
  }

  recent.push(now);
  buckets.set(key, { timestamps: recent });

  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - recent.length),
    resetAt: Math.ceil((now + WINDOW_MS) / 1000),
  };
}
