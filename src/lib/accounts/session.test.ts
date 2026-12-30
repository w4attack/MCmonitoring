import { afterEach, describe, expect, it, vi } from "vitest";
import {
  USER_SESSION_COOKIE,
  USER_SESSION_TTL_SECONDS,
  clearUserSessionCookieOptions,
  generateSessionToken,
  hashSessionToken,
  userSessionCookieOptions,
} from "@/lib/accounts/session";

const DAY_MS = 24 * 60 * 60 * 1000;

describe("session constants", () => {
  it("uses the documented cookie name and 30-day TTL", () => {
    expect(USER_SESSION_COOKIE).toBe("mc_user_session");
    expect(USER_SESSION_TTL_SECONDS).toBe(2592000);
  });
});

describe("session tokens", () => {
  it("generates unique URL-safe tokens of at least 43 characters", () => {
    const first = generateSessionToken();
    const second = generateSessionToken();
    expect(first).toMatch(/^[A-Za-z0-9_-]{43,}$/);
    expect(first.length).toBeGreaterThanOrEqual(43);
    expect(first).not.toBe(second);
  });

  it("hashes tokens to a 64-char hex digest that differs from the raw token", () => {
    const token = generateSessionToken();
    const hash = hashSessionToken(token);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toBe(token);
    expect(hash).not.toContain(token);
    expect(hashSessionToken(token)).toBe(hash);
  });
});

describe("user session cookie options", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("sets httpOnly, lax, root path and 30-day maxAge", () => {
    const now = 1_800_000_000_000;
    const options = userSessionCookieOptions(now + 30 * DAY_MS, now, false);
    expect(options).toEqual({
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      path: "/",
      maxAge: 2592000,
    });
  });

  it("keeps a minimum maxAge of 60 seconds like the admin session", () => {
    const now = 1_800_000_000_000;
    expect(userSessionCookieOptions(now - 1000, now, false).maxAge).toBe(60);
  });

  it("defaults secure to true in production and false otherwise", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(userSessionCookieOptions(Date.now() + DAY_MS, Date.now()).secure).toBe(true);
    vi.stubEnv("NODE_ENV", "development");
    expect(userSessionCookieOptions(Date.now() + DAY_MS, Date.now()).secure).toBe(false);
  });

  it("clears the cookie with maxAge 0", () => {
    expect(clearUserSessionCookieOptions(false)).toEqual({
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      path: "/",
      maxAge: 0,
    });
    vi.stubEnv("NODE_ENV", "production");
    expect(clearUserSessionCookieOptions().secure).toBe(true);
  });
});
