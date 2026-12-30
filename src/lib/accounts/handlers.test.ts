import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryRateLimiter } from "@/lib/rate-limit/limiter";
import { hashPassword } from "./password";
import {
  LOGIN_RATE_LIMIT,
  PASSWORD_RATE_LIMIT,
  REGISTER_RATE_LIMIT,
} from "./service";
import { USER_SESSION_COOKIE, hashSessionToken } from "./session";
import type {
  AccountRepository,
  ChangePasswordWithSessionInput,
  PublicUser,
  RegisterUserInput,
  RegisterUserResult,
  UserCredentials,
} from "./types";

const mocks = vi.hoisted(() => ({
  getCookie: vi.fn(),
  getRequestUser: vi.fn(),
  repository: null as unknown,
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: mocks.getCookie }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({}),
}));

vi.mock("./repository", () => ({
  createSupabaseAccountRepository: () => mocks.repository,
}));

vi.mock("./guard", () => ({
  getRequestUser: mocks.getRequestUser,
}));

import {
  handleChangePassword,
  handleLogin,
  handleLogout,
  handleRegister,
  type AccountHandlerDeps,
  type ChangePasswordHandlerDeps,
} from "./handlers";
import { POST as registerRoute } from "@/app/api/auth/register/route";
import { POST as loginRoute } from "@/app/api/auth/login/route";
import { POST as logoutRoute } from "@/app/api/auth/logout/route";
import { POST as passwordRoute } from "@/app/api/account/password/route";

const NOW = new Date("2026-12-30T12:00:00.000Z");
const PASSWORD = "Password123";
const IP = "203.0.113.20";
const DAY_MS = 24 * 60 * 60 * 1000;

interface StoredUser {
  user: PublicUser;
  usernameKey: string;
  passwordHash: string;
}

class TestAccountRepository implements AccountRepository {
  usersById = new Map<string, StoredUser>();
  usersByKey = new Map<string, StoredUser>();
  sessions = new Map<string, { userId: string; expiresAt: Date }>();

  async seedUser(username = "Alice", password = PASSWORD, id = randomUUID()): Promise<PublicUser> {
    const user = { id, username };
    const record = {
      user,
      usernameKey: username.toLowerCase(),
      passwordHash: await hashPassword(password),
    };
    this.usersById.set(user.id, record);
    this.usersByKey.set(record.usernameKey, record);
    return user;
  }

  async createUserWithSession(input: RegisterUserInput): Promise<RegisterUserResult> {
    if (this.usersByKey.has(input.usernameKey)) return { outcome: "username_taken" };
    const user = { id: randomUUID(), username: input.username };
    const record = { user, usernameKey: input.usernameKey, passwordHash: input.passwordHash };
    this.usersById.set(user.id, record);
    this.usersByKey.set(input.usernameKey, record);
    this.sessions.set(input.tokenHash, { userId: user.id, expiresAt: input.expiresAt });
    return { outcome: "created", user };
  }

  async findCredentialsByUsernameKey(usernameKey: string): Promise<UserCredentials | null> {
    const record = this.usersByKey.get(usernameKey);
    return record ? { user: record.user, passwordHash: record.passwordHash } : null;
  }

  async findCredentialsByUserId(userId: string): Promise<UserCredentials | null> {
    const record = this.usersById.get(userId);
    return record ? { user: record.user, passwordHash: record.passwordHash } : null;
  }

  async changePasswordWithSession(input: ChangePasswordWithSessionInput): Promise<boolean> {
    const record = this.usersById.get(input.userId);
    if (!record) return false;
    for (const [tokenHash, session] of this.sessions) {
      if (session.userId === input.userId) this.sessions.delete(tokenHash);
    }
    record.passwordHash = input.passwordHash;
    this.sessions.set(input.tokenHash, { userId: input.userId, expiresAt: input.expiresAt });
    return true;
  }

  async createSession(tokenHash: string, userId: string, expiresAt: Date): Promise<void> {
    this.sessions.set(tokenHash, { userId, expiresAt });
  }

  async findUserBySessionTokenHash(tokenHash: string, now: Date): Promise<PublicUser | null> {
    const session = this.sessions.get(tokenHash);
    if (!session || session.expiresAt.getTime() <= now.getTime()) return null;
    return this.usersById.get(session.userId)?.user ?? null;
  }

  async deleteSession(tokenHash: string): Promise<void> {
    this.sessions.delete(tokenHash);
  }

  async deleteExpiredSessions(now: Date): Promise<void> {
    for (const [tokenHash, session] of this.sessions) {
      if (session.expiresAt.getTime() <= now.getTime()) this.sessions.delete(tokenHash);
    }
  }
}

function jsonRequest(
  path: string,
  body: unknown,
  options: { ip?: string; rawBody?: boolean } = {},
): Request {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": options.ip ?? IP,
    },
    body:
      options.rawBody || typeof body === "string" ? (body as string) : JSON.stringify(body),
  });
}

function makeHandlerDeps(
  repo: TestAccountRepository = new TestAccountRepository(),
  overrides: Partial<AccountHandlerDeps> = {},
): AccountHandlerDeps {
  return {
    createRepository: () => repo,
    registerLimiter: createMemoryRateLimiter(REGISTER_RATE_LIMIT),
    loginLimiter: createMemoryRateLimiter(LOGIN_RATE_LIMIT),
    passwordLimiter: createMemoryRateLimiter(PASSWORD_RATE_LIMIT),
    now: () => NOW,
    ...overrides,
  };
}

function setCookie(response: Response): string {
  return response.headers.get("set-cookie") ?? "";
}

function cookieValue(response: Response): string {
  const match = setCookie(response).match(new RegExp(`^${USER_SESSION_COOKIE}=([^;]+)`));
  return match?.[1] ?? "";
}

function expectSessionCookie(response: Response, maxAge = "2592000"): void {
  const cookie = setCookie(response);
  expect(cookie).toContain(`${USER_SESSION_COOKIE}=`);
  expect(cookie).toContain("HttpOnly");
  expect(cookie).toContain("SameSite=lax");
  expect(cookie).toContain("Path=/");
  expect(cookie).toContain(`Max-Age=${maxAge}`);
}

beforeEach(() => {
  mocks.getCookie.mockReset();
  mocks.getRequestUser.mockReset();
  mocks.repository = new TestAccountRepository();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("handleRegister", () => {
  it("returns 201 with a session cookie and a hashed stored token", async () => {
    const repo = new TestAccountRepository();
    const response = await handleRegister(
      jsonRequest("/api/auth/register", { username: "Alice", password: PASSWORD }),
      makeHandlerDeps(repo),
    );

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body).toEqual({
      ok: true,
      user: { id: expect.any(String), username: "Alice" },
    });
    expectSessionCookie(response);
    const token = cookieValue(response);
    expect(token).toMatch(/^[A-Za-z0-9_-]{43,}$/);
    expect(repo.sessions.has(hashSessionToken(token))).toBe(true);
    expect(JSON.stringify(body)).not.toContain(PASSWORD);
    expect(JSON.stringify(body)).not.toContain("scrypt$");
    expect(setCookie(response)).not.toContain(PASSWORD);
  });

  it("returns 400 with field errors without a cookie", async () => {
    const repo = new TestAccountRepository();
    const response = await handleRegister(
      jsonRequest("/api/auth/register", { username: "ab", password: "short" }),
      makeHandlerDeps(repo),
    );

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe("Проверьте правильность заполнения полей");
    expect(body.errors.username).toBeTruthy();
    expect(body.errors.password).toBeTruthy();
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(repo.usersByKey.size).toBe(0);
  });

  it("returns 400 for malformed JSON", async () => {
    const response = await handleRegister(
      jsonRequest("/api/auth/register", "{bad", { rawBody: true }),
      makeHandlerDeps(),
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Некорректный запрос" });
  });

  it("returns 409 when the username is taken", async () => {
    const repo = new TestAccountRepository();
    await repo.seedUser("Alice");
    const response = await handleRegister(
      jsonRequest("/api/auth/register", { username: "ALICE", password: PASSWORD }),
      makeHandlerDeps(repo),
    );

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: expect.any(String) });
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("returns 429 with Retry-After and counts invalid attempts", async () => {
    const repo = new TestAccountRepository();
    const registerLimiter = createMemoryRateLimiter({ limit: 1, windowMs: 60 * 60 * 1000 });
    const deps = makeHandlerDeps(repo, { registerLimiter });
    const invalid = await handleRegister(
      jsonRequest("/api/auth/register", { username: "", password: "" }),
      deps,
    );
    expect(invalid.status).toBe(400);

    const response = await handleRegister(
      jsonRequest("/api/auth/register", { username: "Alice", password: PASSWORD }),
      deps,
    );
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("3600");
    expect(await response.json()).toEqual({ error: expect.any(String) });
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("returns 503 on repository failure without leaking secrets", async () => {
    const repo = new TestAccountRepository();
    vi.spyOn(repo, "createUserWithSession").mockRejectedValue(new Error("db down"));
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const response = await handleRegister(
      jsonRequest("/api/auth/register", { username: "Alice", password: PASSWORD }),
      makeHandlerDeps(repo),
    );

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: expect.any(String) });
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(consoleError).toHaveBeenCalled();
    expect(consoleError.mock.calls.flat().map(String).join(" ")).not.toContain(PASSWORD);
  });
});

describe("handleLogin", () => {
  it("returns 200 with a session cookie for valid credentials", async () => {
    const repo = new TestAccountRepository();
    const user = await repo.seedUser("Alice");
    const response = await handleLogin(
      jsonRequest("/api/auth/login", { username: "ALICE", password: PASSWORD }),
      makeHandlerDeps(repo),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, user });
    expectSessionCookie(response);
    const token = cookieValue(response);
    expect(repo.sessions.has(hashSessionToken(token))).toBe(true);
  });

  it("returns 400 for invalid input", async () => {
    const response = await handleLogin(
      jsonRequest("/api/auth/login", { username: "", password: "" }),
      makeHandlerDeps(),
    );
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe("Проверьте правильность заполнения полей");
    expect(body.errors.username).toBeTruthy();
  });

  it("returns generic 401 for wrong passwords and unknown usernames", async () => {
    const repo = new TestAccountRepository();
    await repo.seedUser("Alice");
    const deps = makeHandlerDeps(repo);

    const wrong = await handleLogin(
      jsonRequest("/api/auth/login", { username: "Alice", password: "WrongPass123" }),
      deps,
    );
    expect(wrong.status).toBe(401);
    expect(await wrong.json()).toEqual({ error: "Неверный юзернейм или пароль." });
    expect(wrong.headers.get("set-cookie")).toBeNull();

    const unknown = await handleLogin(
      jsonRequest("/api/auth/login", { username: "Nobody", password: PASSWORD }),
      deps,
    );
    expect(unknown.status).toBe(401);
    expect(await unknown.json()).toEqual({ error: "Неверный юзернейм или пароль." });
    expect(unknown.headers.get("set-cookie")).toBeNull();
  });

  it("returns 429 with Retry-After after the login limit", async () => {
    const repo = new TestAccountRepository();
    await repo.seedUser("Alice");
    const loginLimiter = createMemoryRateLimiter({ limit: 1, windowMs: 15 * 60 * 1000 });
    const deps = makeHandlerDeps(repo, { loginLimiter });
    const invalid = await handleLogin(
      jsonRequest("/api/auth/login", { username: "", password: "" }),
      deps,
    );
    expect(invalid.status).toBe(400);

    const response = await handleLogin(
      jsonRequest("/api/auth/login", { username: "Alice", password: PASSWORD }),
      deps,
    );
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("900");
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("returns 503 on repository failure without leaking secrets", async () => {
    const repo = new TestAccountRepository();
    await repo.seedUser("Alice");
    vi.spyOn(repo, "findCredentialsByUsernameKey").mockRejectedValue(new Error("db down"));
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const response = await handleLogin(
      jsonRequest("/api/auth/login", { username: "Alice", password: PASSWORD }),
      makeHandlerDeps(repo),
    );

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: expect.any(String) });
    expect(consoleError).toHaveBeenCalled();
    expect(consoleError.mock.calls.flat().map(String).join(" ")).not.toContain(PASSWORD);
  });
});

describe("handleChangePassword", () => {
  function passwordDeps(
    repo: TestAccountRepository,
    authenticate: () => Promise<PublicUser | null>,
    overrides: Partial<AccountHandlerDeps> = {},
  ): ChangePasswordHandlerDeps {
    return { ...makeHandlerDeps(repo, overrides), authenticate };
  }

  it("checks authentication before parsing the body", async () => {
    const repo = new TestAccountRepository();
    const createRepository = vi.fn(() => repo);
    const authenticate = vi.fn(async () => null);
    const response = await handleChangePassword(
      jsonRequest("/api/account/password", "{bad", { rawBody: true }),
      { ...passwordDeps(repo, authenticate), createRepository },
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Требуется вход в аккаунт." });
    expect(authenticate).toHaveBeenCalledTimes(1);
    expect(createRepository).not.toHaveBeenCalled();
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("returns 503 when authentication fails before parsing the body", async () => {
    const repo = new TestAccountRepository();
    const createRepository = vi.fn(() => repo);
    const authenticate = vi.fn(async (): Promise<PublicUser | null> => {
      throw new Error("db down");
    });
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const response = await handleChangePassword(
      jsonRequest("/api/account/password", "{bad", { rawBody: true }),
      { ...passwordDeps(repo, authenticate), createRepository },
    );

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: expect.any(String) });
    expect(createRepository).not.toHaveBeenCalled();
    expect(consoleError).toHaveBeenCalled();
  });

  it("returns 400 with a currentPassword error for a wrong current password", async () => {
    const repo = new TestAccountRepository();
    const user = await repo.seedUser("Alice");
    const response = await handleChangePassword(
      jsonRequest("/api/account/password", {
        currentPassword: "WrongPass123",
        newPassword: "NewPass123",
      }),
      passwordDeps(repo, async () => user),
    );

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.errors.currentPassword).toBe("Неверный текущий пароль.");
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("rejects an overlong new password before hashing or changing", async () => {
    const repo = new TestAccountRepository();
    const user = await repo.seedUser("Alice");
    const changePassword = vi.spyOn(repo, "changePasswordWithSession");
    const response = await handleChangePassword(
      jsonRequest("/api/account/password", {
        currentPassword: PASSWORD,
        newPassword: "a".repeat(129),
      }),
      passwordDeps(repo, async () => user),
    );

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.errors.newPassword).toBeTruthy();
    expect(changePassword).not.toHaveBeenCalled();
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("returns 200 with a fresh session cookie and revokes old sessions", async () => {
    const repo = new TestAccountRepository();
    const user = await repo.seedUser("Alice", "OldPass123");
    await repo.createSession(hashSessionToken("old-token"), user.id, new Date(NOW.getTime() + DAY_MS));
    const response = await handleChangePassword(
      jsonRequest("/api/account/password", {
        currentPassword: "OldPass123",
        newPassword: "NewPass123",
      }),
      passwordDeps(repo, async () => user),
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({ ok: true });
    expectSessionCookie(response);
    const token = cookieValue(response);
    expect(token).not.toBe("old-token");
    expect(repo.sessions.has(hashSessionToken("old-token"))).toBe(false);
    expect(repo.sessions.has(hashSessionToken(token))).toBe(true);
    expect(repo.usersById.get(user.id)?.passwordHash).not.toContain("NewPass123");
    expect(JSON.stringify(body)).not.toContain("NewPass123");
  });

  it("returns 429 with Retry-After per user", async () => {
    const repo = new TestAccountRepository();
    const user = await repo.seedUser("Alice");
    const passwordLimiter = createMemoryRateLimiter({ limit: 1, windowMs: 60 * 60 * 1000 });
    const authenticate = async () => user;
    const first = await handleChangePassword(
      jsonRequest("/api/account/password", {
        currentPassword: "WrongPass123",
        newPassword: "NewPass123",
      }),
      passwordDeps(repo, authenticate, { passwordLimiter }),
    );
    expect(first.status).toBe(400);

    const response = await handleChangePassword(
      jsonRequest("/api/account/password", {
        currentPassword: PASSWORD,
        newPassword: "NewPass123",
      }),
      passwordDeps(repo, authenticate, { passwordLimiter }),
    );
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("3600");
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("returns 503 on repository failure without leaking passwords", async () => {
    const repo = new TestAccountRepository();
    const user = await repo.seedUser("Alice");
    vi.spyOn(repo, "changePasswordWithSession").mockRejectedValue(new Error("db down"));
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const response = await handleChangePassword(
      jsonRequest("/api/account/password", {
        currentPassword: PASSWORD,
        newPassword: "NewPass123",
      }),
      passwordDeps(repo, async () => user),
    );

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: expect.any(String) });
    const logged = consoleError.mock.calls.flat().map(String).join(" ");
    expect(logged).not.toContain(PASSWORD);
    expect(logged).not.toContain("NewPass123");
    expect(logged).not.toContain("scrypt$");
  });
});

describe("handleLogout", () => {
  it("deletes the session and clears the cookie", async () => {
    const repo = new TestAccountRepository();
    const deleteSession = vi.spyOn(repo, "deleteSession");
    const response = await handleLogout({
      sessionToken: "raw-token",
      createRepository: () => repo,
    });

    expect(deleteSession).toHaveBeenCalledWith(hashSessionToken("raw-token"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expectSessionCookie(response, "0");
  });

  it("clears the cookie without touching the repository when no token exists", async () => {
    const repo = new TestAccountRepository();
    const deleteSession = vi.spyOn(repo, "deleteSession");
    const response = await handleLogout({
      sessionToken: null,
      createRepository: () => repo,
    });

    expect(deleteSession).not.toHaveBeenCalled();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expectSessionCookie(response, "0");
  });

  it("returns 503 without clearing the cookie when session deletion fails", async () => {
    const repo = new TestAccountRepository();
    vi.spyOn(repo, "deleteSession").mockRejectedValue(new Error("db down"));
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const response = await handleLogout({
      sessionToken: "raw-token",
      createRepository: () => repo,
    });

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: expect.any(String) });
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(consoleError).toHaveBeenCalled();
  });
});

describe("account route handlers", () => {
  function getRepository(): TestAccountRepository {
    return mocks.repository as TestAccountRepository;
  }

  it("POST /api/auth/register sets the session cookie and returns 201", async () => {
    mocks.repository = new TestAccountRepository();
    const response = await registerRoute(
      jsonRequest(
        "/api/auth/register",
        { username: "RouteUser", password: PASSWORD },
        { ip: "198.51.100.1" },
      ),
    );

    expect(response.status).toBe(201);
    expectSessionCookie(response);
    expect(await response.json()).toEqual({
      ok: true,
      user: { id: expect.any(String), username: "RouteUser" },
    });
  });

  it("POST /api/auth/login returns 200 for valid credentials", async () => {
    const repo = new TestAccountRepository();
    mocks.repository = repo;
    const user = await repo.seedUser("RouteLogin");
    const response = await loginRoute(
      jsonRequest(
        "/api/auth/login",
        { username: "RouteLogin", password: PASSWORD },
        { ip: "198.51.100.2" },
      ),
    );

    expect(response.status).toBe(200);
    expectSessionCookie(response);
    expect(await response.json()).toEqual({ ok: true, user });
  });

  it("POST /api/auth/logout reads the cookie, revokes the session, and clears the cookie", async () => {
    const repo = new TestAccountRepository();
    mocks.repository = repo;
    mocks.getCookie.mockReturnValue({ value: "route-token" });
    const deleteSession = vi.spyOn(repo, "deleteSession");

    const response = await logoutRoute();

    expect(mocks.getCookie).toHaveBeenCalledWith(USER_SESSION_COOKIE);
    expect(deleteSession).toHaveBeenCalledWith(hashSessionToken("route-token"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expectSessionCookie(response, "0");
  });

  it("POST /api/auth/logout clears the cookie when no token is present", async () => {
    const repo = new TestAccountRepository();
    mocks.repository = repo;
    mocks.getCookie.mockReturnValue(undefined);
    const deleteSession = vi.spyOn(repo, "deleteSession");

    const response = await logoutRoute();

    expect(deleteSession).not.toHaveBeenCalled();
    expect(response.status).toBe(200);
    expectSessionCookie(response, "0");
  });

  it("POST /api/account/password returns 401 before parsing when unauthenticated", async () => {
    const repo = new TestAccountRepository();
    mocks.repository = repo;
    mocks.getRequestUser.mockResolvedValue(null);
    const findCredentials = vi.spyOn(repo, "findCredentialsByUserId");

    const response = await passwordRoute(
      jsonRequest("/api/account/password", "{bad", { rawBody: true }),
    );

    expect(mocks.getRequestUser).toHaveBeenCalled();
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Требуется вход в аккаунт." });
    expect(findCredentials).not.toHaveBeenCalled();
  });

  it("POST /api/account/password returns 503 when the guard fails before parsing", async () => {
    mocks.repository = new TestAccountRepository();
    mocks.getRequestUser.mockRejectedValue(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const response = await passwordRoute(
      jsonRequest("/api/account/password", "{bad", { rawBody: true }),
    );

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: expect.any(String) });
  });

  it("POST /api/account/password changes the password for the authenticated user", async () => {
    const repo = new TestAccountRepository();
    mocks.repository = repo;
    const user = await repo.seedUser("RouteAccount", "OldPass123");
    mocks.getRequestUser.mockResolvedValue(user);

    const response = await passwordRoute(
      jsonRequest(
        "/api/account/password",
        { currentPassword: "OldPass123", newPassword: "NewPass123" },
        { ip: "198.51.100.3" },
      ),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expectSessionCookie(response);
    expect(repo.usersById.get(user.id)?.passwordHash).not.toContain("NewPass123");
    expect(getRepository().sessions.size).toBe(1);
  });
});
