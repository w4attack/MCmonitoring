import { describe, expect, it, vi } from "vitest";
import {
  ADMIN_SESSION_COOKIE,
  adminClearSessionCookieOptions,
  adminSessionCookieOptions,
  getAdminEmail,
  isAdminEmail,
  normalizeEmail,
} from "@/lib/auth/config";
import {
  authenticateAdmin,
  adminLoginErrorStatus,
  resolveAdminSession,
  toAdminApiAuth,
} from "@/lib/auth/service";
import { parseLoginInput } from "@/lib/auth/validation";
import type { AdminAuthApi, AdminSession } from "@/lib/auth/types";

const ADMIN_EMAIL = "admin@example.com";
const PASSWORD = "correct horse battery staple";

function makeSession(overrides: Partial<AdminSession> = {}): AdminSession {
  return {
    accessToken: "access-token-123",
    expiresAt: 1_800_000_000,
    user: { id: "user-1", email: ADMIN_EMAIL },
    ...overrides,
  };
}

function makeApi(overrides: Partial<AdminAuthApi> = {}) {
  const api: AdminAuthApi = {
    signInWithPassword: vi.fn(async () => ({ ok: true as const, session: makeSession() })),
    getUser: vi.fn(async () => ({
      ok: true as const,
      user: { id: "user-1", email: ADMIN_EMAIL },
    })),
    revokeSession: vi.fn(async () => {}),
    ...overrides,
  };
  return api;
}

describe("admin email allowlist", () => {
  it("normalizes email with trim and lowercase", () => {
    expect(normalizeEmail("  Admin@Example.COM ")).toBe("admin@example.com");
  });

  it("reads configured admin email normalized from env", () => {
    expect(getAdminEmail({ ADMIN_EMAIL: "  Admin@Example.COM " })).toBe("admin@example.com");
    expect(getAdminEmail({})).toBeNull();
    expect(getAdminEmail({ ADMIN_EMAIL: "   " })).toBeNull();
  });

  it("allows only the configured email, case-insensitively", () => {
    expect(isAdminEmail("ADMIN@example.com", ADMIN_EMAIL)).toBe(true);
    expect(isAdminEmail("  admin@example.com ", ADMIN_EMAIL)).toBe(true);
    expect(isAdminEmail("other@example.com", ADMIN_EMAIL)).toBe(false);
  });

  it("denies when user email or allowlist is missing", () => {
    expect(isAdminEmail(null, ADMIN_EMAIL)).toBe(false);
    expect(isAdminEmail(ADMIN_EMAIL, null)).toBe(false);
    expect(isAdminEmail(ADMIN_EMAIL, "")).toBe(false);
  });
});

describe("admin login validation", () => {
  it("accepts valid credentials and normalizes the email", () => {
    expect(parseLoginInput({ email: " Admin@Example.com ", password: PASSWORD })).toEqual({
      ok: true,
      data: { email: "admin@example.com", password: PASSWORD },
    });
  });

  it("returns Russian field errors for empty fields", () => {
    const result = parseLoginInput({ email: "", password: "" });
    expect(result).toEqual({
      ok: false,
      errors: { email: "Введите email", password: "Введите пароль" },
    });
  });

  it("returns a Russian error for an invalid email", () => {
    const result = parseLoginInput({ email: "not-an-email", password: PASSWORD });
    expect(result).toEqual({ ok: false, errors: { email: "Введите корректный email" } });
  });

  it("returns field errors for non-object input", () => {
    expect(parseLoginInput(null)).toEqual({
      ok: false,
      errors: { email: "Введите email", password: "Введите пароль" },
    });
  });
});

describe("authenticateAdmin", () => {
  it("logs in allowlisted admin and returns session", async () => {
    const api = makeApi();
    const result = await authenticateAdmin(
      { email: " Admin@Example.com ", password: PASSWORD },
      { api, adminEmail: ADMIN_EMAIL },
    );
    expect(result).toEqual({
      status: "success",
      accessToken: "access-token-123",
      expiresAt: 1_800_000_000,
      email: ADMIN_EMAIL,
      userId: "user-1",
    });
    expect(api.signInWithPassword).toHaveBeenCalledWith(ADMIN_EMAIL, PASSWORD);
    expect(api.revokeSession).not.toHaveBeenCalled();
  });

  it("rejects invalid input without calling Supabase", async () => {
    const api = makeApi();
    const result = await authenticateAdmin({ email: "bad", password: "" }, { api, adminEmail: ADMIN_EMAIL });
    expect(result).toMatchObject({ status: "invalid_input", error: "Проверьте правильность заполнения полей" });
    expect(api.signInWithPassword).not.toHaveBeenCalled();
  });

  it("maps wrong credentials to Russian error", async () => {
    const api = makeApi({
      signInWithPassword: vi.fn(async () => ({ ok: false as const, code: "invalid_credentials" as const })),
    });
    const result = await authenticateAdmin(
      { email: ADMIN_EMAIL, password: "wrong" },
      { api, adminEmail: ADMIN_EMAIL },
    );
    expect(result).toEqual({ status: "invalid_credentials", error: "Неверный email или пароль." });
  });

  it("maps rate limit and unavailable errors to Russian messages", async () => {
    const rateLimited = makeApi({
      signInWithPassword: vi.fn(async () => ({ ok: false as const, code: "rate_limited" as const })),
    });
    expect(
      await authenticateAdmin({ email: ADMIN_EMAIL, password: PASSWORD }, { api: rateLimited, adminEmail: ADMIN_EMAIL }),
    ).toEqual({
      status: "rate_limited",
      error: "Слишком много попыток входа. Попробуйте позже.",
    });

    const unavailable = makeApi({
      signInWithPassword: vi.fn(async () => ({ ok: false as const, code: "unavailable" as const })),
    });
    expect(
      await authenticateAdmin({ email: ADMIN_EMAIL, password: PASSWORD }, { api: unavailable, adminEmail: ADMIN_EMAIL }),
    ).toEqual({
      status: "unavailable",
      error: "Не удалось войти. Попробуйте ещё раз позже.",
    });
  });

  it("denies authenticated non-admin and revokes their session", async () => {
    const session = makeSession({ user: { id: "user-2", email: "other@example.com" } });
    const api = makeApi({
      signInWithPassword: vi.fn(async () => ({ ok: true as const, session })),
    });
    const result = await authenticateAdmin(
      { email: "other@example.com", password: PASSWORD },
      { api, adminEmail: ADMIN_EMAIL },
    );
    expect(result).toEqual({
      status: "forbidden",
      error: "Доступ запрещён: этот email не входит в список администраторов.",
    });
    expect(api.revokeSession).toHaveBeenCalledWith("access-token-123");
  });

  it("denies when allowlist is not configured", async () => {
    const api = makeApi();
    const result = await authenticateAdmin(
      { email: ADMIN_EMAIL, password: PASSWORD },
      { api, adminEmail: null },
    );
    expect(result.status).toBe("forbidden");
    expect(api.revokeSession).toHaveBeenCalledWith("access-token-123");
  });

  it("maps result statuses for the API route", () => {
    expect(adminLoginErrorStatus("invalid_input")).toBe(400);
    expect(adminLoginErrorStatus("invalid_credentials")).toBe(401);
    expect(adminLoginErrorStatus("forbidden")).toBe(403);
    expect(adminLoginErrorStatus("rate_limited")).toBe(429);
    expect(adminLoginErrorStatus("unavailable")).toBe(503);
  });
});

describe("resolveAdminSession", () => {
  it("returns unauthenticated when token is missing", async () => {
    const api = makeApi();
    expect(await resolveAdminSession(undefined, { api, adminEmail: ADMIN_EMAIL })).toEqual({
      status: "unauthenticated",
    });
    expect(api.getUser).not.toHaveBeenCalled();
  });

  it("returns expired when Supabase rejects the token", async () => {
    const api = makeApi({
      getUser: vi.fn(async () => ({ ok: false as const, code: "invalid_token" as const })),
    });
    expect(await resolveAdminSession("bad-token", { api, adminEmail: ADMIN_EMAIL })).toEqual({
      status: "expired",
    });
  });

  it("returns unavailable on auth service failure", async () => {
    const api = makeApi({
      getUser: vi.fn(async () => ({ ok: false as const, code: "unavailable" as const })),
    });
    expect(await resolveAdminSession("token", { api, adminEmail: ADMIN_EMAIL })).toEqual({
      status: "unavailable",
    });
  });

  it("returns forbidden for a valid non-admin user", async () => {
    const api = makeApi({
      getUser: vi.fn(async () => ({
        ok: true as const,
        user: { id: "user-2", email: "other@example.com" },
      })),
    });
    expect(await resolveAdminSession("token", { api, adminEmail: ADMIN_EMAIL })).toEqual({
      status: "forbidden",
    });
  });

  it("returns authenticated session for allowlisted admin", async () => {
    const api = makeApi();
    expect(await resolveAdminSession("token", { api, adminEmail: ADMIN_EMAIL })).toEqual({
      status: "authenticated",
      email: ADMIN_EMAIL,
      userId: "user-1",
    });
    expect(api.getUser).toHaveBeenCalledWith("token");
  });
});

describe("toAdminApiAuth", () => {
  it("maps an authenticated admin session to ok", () => {
    expect(
      toAdminApiAuth({ status: "authenticated", email: ADMIN_EMAIL, userId: "user-1" }),
    ).toEqual({ ok: true, email: ADMIN_EMAIL, userId: "user-1" });
  });

  it("maps unauthenticated and expired sessions to 401", () => {
    for (const state of [{ status: "unauthenticated" as const }, { status: "expired" as const }]) {
      expect(toAdminApiAuth(state)).toEqual({
        ok: false,
        status: 401,
        error: "Требуется вход администратора.",
      });
    }
  });

  it("maps forbidden and unavailable sessions to 403 and 503", () => {
    expect(toAdminApiAuth({ status: "forbidden" })).toEqual({
      ok: false,
      status: 403,
      error: "Доступ запрещён.",
    });
    expect(toAdminApiAuth({ status: "unavailable" })).toEqual({
      ok: false,
      status: 503,
      error: "Не удалось проверить сессию администратора.",
    });
  });
});

describe("admin session cookie options", () => {
  it("uses secure httpOnly sameSite cookie when requested", () => {
    const options = adminSessionCookieOptions(4_600, 1_000_000, true);
    expect(options).toEqual({
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
      maxAge: 3600,
    });
    expect(adminSessionCookieOptions(1_000, 1_000_000, false).maxAge).toBe(60);
  });

  it("clears the same cookie path and attributes", () => {
    expect(adminClearSessionCookieOptions(false)).toEqual({
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      path: "/",
      maxAge: 0,
    });
    expect(ADMIN_SESSION_COOKIE).toBe("mc_admin_session");
  });
});
