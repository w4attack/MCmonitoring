import { describe, expect, it, vi } from "vitest";
import { createMemoryRateLimiter } from "@/lib/rate-limit/limiter";
import {
  createDurableRateLimiter,
  createSupabaseRateLimiter,
} from "@/lib/rate-limit/durable";

function rpcClient(result: { data: unknown; error: { message: string } | null }) {
  const rpc = vi.fn(async () => result);
  return { rpc };
}

describe("createSupabaseRateLimiter", () => {
  it("consumes the shared limit through the RPC and maps the result", async () => {
    const client = rpcClient({
      data: [{ allowed: true, remaining: 2, retry_after_seconds: 0 }],
      error: null,
    });
    const limiter = createSupabaseRateLimiter(
      { limit: 3, windowMs: 1_500 },
      "api",
      { createClient: () => client as never },
    );

    await expect(limiter.check("api-key:key-1")).resolves.toEqual({
      allowed: true,
      remaining: 2,
      retryAfterSeconds: 0,
    });
    expect(client.rpc).toHaveBeenCalledWith("consume_rate_limit", {
      p_key: "api:api-key:key-1",
      p_limit: 3,
      p_window_seconds: 2,
    });
  });

  it("maps a denied result with rounded-up retry seconds", async () => {
    const client = rpcClient({
      data: [{ allowed: false, remaining: 0, retry_after_seconds: 37.2 }],
      error: null,
    });
    const limiter = createSupabaseRateLimiter(
      { limit: 3, windowMs: 60_000 },
      "vote",
      { createClient: () => client as never },
    );

    await expect(limiter.check("203.0.113.7")).resolves.toEqual({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 38,
    });
  });

  it("falls back to the memory limiter and reports store errors", async () => {
    const client = rpcClient({ data: null, error: { message: "rpc down" } });
    const reportError = vi.fn();
    const fallback = createMemoryRateLimiter({ limit: 1, windowMs: 60_000 });
    const limiter = createSupabaseRateLimiter(
      { limit: 1, windowMs: 60_000 },
      "submission",
      { createClient: () => client as never, fallback, reportError },
    );
    const now = new Date("2026-12-28T12:00:00.000Z");

    await expect(limiter.check("198.51.100.1", now)).resolves.toEqual({
      allowed: true,
      remaining: 0,
      retryAfterSeconds: 0,
    });
    await expect(limiter.check("198.51.100.1", now)).resolves.toEqual({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 60,
    });
    expect(reportError).toHaveBeenCalledTimes(2);
  });

  it("falls back when the RPC returns malformed data", async () => {
    const client = rpcClient({ data: { allowed: "yes" }, error: null });
    const reportError = vi.fn();
    const limiter = createSupabaseRateLimiter(
      { limit: 1, windowMs: 60_000 },
      "api",
      { createClient: () => client as never, reportError },
    );

    await expect(limiter.check("key-1")).resolves.toMatchObject({ allowed: true });
    expect(reportError).toHaveBeenCalled();
  });
});

describe("createDurableRateLimiter", () => {
  it("uses the in-memory limiter in the test environment", async () => {
    const limiter = createDurableRateLimiter({ limit: 2, windowMs: 60_000 }, "test");
    const now = new Date("2026-12-28T12:00:00.000Z");
    expect(limiter.check("key", now)).toEqual({
      allowed: true,
      remaining: 1,
      retryAfterSeconds: 0,
    });
  });
});
