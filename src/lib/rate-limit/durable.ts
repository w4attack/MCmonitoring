import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  createMemoryRateLimiter,
  validateRateLimitPolicy,
  type RateLimitPolicy,
  type RateLimitResult,
  type RateLimiter,
} from "./limiter";

type RateLimitClient = Pick<SupabaseClient, "rpc">;

export interface SupabaseRateLimiterOptions {
  createClient?: () => RateLimitClient;
  fallback?: RateLimiter;
  reportError?: (error: unknown) => void;
}

function parseResult(data: unknown): RateLimitResult {
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row !== "object") {
    throw new Error("Invalid rate limit response");
  }
  const record = row as Record<string, unknown>;
  if (
    typeof record.allowed !== "boolean" ||
    typeof record.remaining !== "number" ||
    !Number.isFinite(record.remaining) ||
    typeof record.retry_after_seconds !== "number" ||
    !Number.isFinite(record.retry_after_seconds)
  ) {
    throw new Error("Invalid rate limit response");
  }
  if (record.allowed) {
    return {
      allowed: true,
      remaining: Math.max(0, Math.trunc(record.remaining)),
      retryAfterSeconds: 0,
    };
  }
  return {
    allowed: false,
    remaining: 0,
    retryAfterSeconds: Math.max(1, Math.ceil(record.retry_after_seconds)),
  };
}

export function createSupabaseRateLimiter(
  policy: RateLimitPolicy,
  scope: string,
  options: SupabaseRateLimiterOptions = {},
): RateLimiter {
  validateRateLimitPolicy(policy);
  const fallback = options.fallback ?? createMemoryRateLimiter(policy);
  const createClient = options.createClient ?? createAdminClient;
  const reportError =
    options.reportError ??
    ((error: unknown) => {
      console.error(
        `Rate limit store failed (${scope}):`,
        error instanceof Error ? error.message : error,
      );
    });
  const windowSeconds = Math.max(1, Math.ceil(policy.windowMs / 1000));

  return {
    async check(key, now = new Date()) {
      try {
        const client = createClient();
        const { data, error } = await client.rpc("consume_rate_limit", {
          p_key: `${scope}:${key}`,
          p_limit: policy.limit,
          p_window_seconds: windowSeconds,
        });
        if (error) throw new Error(error.message || "consume_rate_limit failed");
        return parseResult(data);
      } catch (error) {
        reportError(error);
        return await fallback.check(key, now);
      }
    },
  };
}

export function createDurableRateLimiter(
  policy: RateLimitPolicy,
  scope: string,
): RateLimiter {
  validateRateLimitPolicy(policy);
  if (
    process.env.NODE_ENV === "test" ||
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return createMemoryRateLimiter(policy);
  }
  return createSupabaseRateLimiter(policy, scope);
}
