export interface RateLimitPolicy {
  limit: number;
  windowMs: number;
}

export type RateLimitResult =
  | { allowed: true; remaining: number; retryAfterSeconds: 0 }
  | { allowed: false; remaining: 0; retryAfterSeconds: number };

export interface SyncRateLimiter {
  check(key: string, now?: Date): RateLimitResult;
}

export interface RateLimiter {
  check(key: string, now?: Date): RateLimitResult | Promise<RateLimitResult>;
}

const SWEEP_EVERY = 500;

export function validateRateLimitPolicy(policy: RateLimitPolicy): void {
  if (!Number.isInteger(policy.limit) || policy.limit < 1) {
    throw new RangeError("Rate limit must be a positive integer");
  }
  if (!Number.isFinite(policy.windowMs) || policy.windowMs <= 0) {
    throw new RangeError("Rate limit window must be a positive number");
  }
}

export function createMemoryRateLimiter(policy: RateLimitPolicy): SyncRateLimiter {
  validateRateLimitPolicy(policy);

  const hits = new Map<string, number[]>();
  let checksSinceSweep = 0;

  function activeHits(key: string, nowMs: number): number[] {
    const timestamps = hits.get(key);
    if (!timestamps) return [];
    const cutoff = nowMs - policy.windowMs;
    const fresh = timestamps.filter((timestamp) => timestamp > cutoff);
    if (fresh.length > 0) {
      hits.set(key, fresh);
    } else {
      hits.delete(key);
    }
    return fresh;
  }

  return {
    check(key, now = new Date()) {
      const nowMs = now.getTime();
      const timestamps = activeHits(key, nowMs);

      checksSinceSweep += 1;
      if (checksSinceSweep >= SWEEP_EVERY) {
        checksSinceSweep = 0;
        for (const trackedKey of Array.from(hits.keys())) {
          activeHits(trackedKey, nowMs);
        }
      }

      if (timestamps.length >= policy.limit) {
        const oldest = timestamps[0];
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((oldest + policy.windowMs - nowMs) / 1000),
        );
        return { allowed: false, remaining: 0, retryAfterSeconds };
      }

      timestamps.push(nowMs);
      hits.set(key, timestamps);
      return {
        allowed: true,
        remaining: policy.limit - timestamps.length,
        retryAfterSeconds: 0,
      };
    },
  };
}
