import { describe, expect, it } from "vitest";
import { createMemoryRateLimiter } from "@/lib/rate-limit/limiter";

describe("createMemoryRateLimiter", () => {
  it("rejects non-positive policies", () => {
    expect(() => createMemoryRateLimiter({ limit: 0, windowMs: 1000 })).toThrow(RangeError);
    expect(() => createMemoryRateLimiter({ limit: 1, windowMs: 0 })).toThrow(RangeError);
  });

  it("allows up to the limit inside the window and denies the next request", () => {
    const limiter = createMemoryRateLimiter({ limit: 2, windowMs: 60_000 });
    const start = new Date("2026-12-28T12:00:00.000Z");

    expect(limiter.check("203.0.113.7", start)).toEqual({
      allowed: true,
      remaining: 1,
      retryAfterSeconds: 0,
    });
    expect(limiter.check("203.0.113.7", start)).toEqual({
      allowed: true,
      remaining: 0,
      retryAfterSeconds: 0,
    });
    expect(limiter.check("203.0.113.7", start)).toEqual({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 60,
    });
  });

  it("reports retry-after in whole seconds and allows again after the window", () => {
    const limiter = createMemoryRateLimiter({ limit: 1, windowMs: 60_000 });
    const start = new Date("2026-12-28T12:00:00.000Z");

    limiter.check("203.0.113.7", start);
    expect(
      limiter.check("203.0.113.7", new Date(start.getTime() + 59_500)),
    ).toEqual({ allowed: false, remaining: 0, retryAfterSeconds: 1 });
    expect(
      limiter.check("203.0.113.7", new Date(start.getTime() + 60_000)),
    ).toEqual({ allowed: true, remaining: 0, retryAfterSeconds: 0 });
  });

  it("tracks keys independently and slides the window", () => {
    const limiter = createMemoryRateLimiter({ limit: 2, windowMs: 10_000 });
    const start = new Date("2026-12-28T12:00:00.000Z").getTime();

    limiter.check("first-ip", new Date(start));
    limiter.check("first-ip", new Date(start + 5_000));
    expect(limiter.check("second-ip", new Date(start + 6_000)).allowed).toBe(true);
    expect(limiter.check("first-ip", new Date(start + 8_000)).allowed).toBe(false);
    expect(limiter.check("first-ip", new Date(start + 10_000)).allowed).toBe(true);
  });

  it("stays bounded when many unique keys are checked", () => {
    const limiter = createMemoryRateLimiter({ limit: 1, windowMs: 1_000 });
    const start = new Date("2026-12-28T12:00:00.000Z").getTime();

    for (let index = 0; index < 1_200; index += 1) {
      expect(limiter.check(`ip-${index}`, new Date(start)).allowed).toBe(true);
    }
    expect(limiter.check("ip-0", new Date(start + 2_000)).allowed).toBe(true);
  });
});
