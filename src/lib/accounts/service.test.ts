import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRateLimiter } from "@/lib/rate-limit/limiter";
import { hashPassword, verifyPassword } from "./password";
import {
  LOGIN_RATE_LIMIT,
  PASSWORD_RATE_LIMIT,
  REGISTER_RATE_LIMIT,
  changeAccountPassword,
  loginAccount,
  logoutAccount,
  registerAccount,
  resolveAccountSession,
  type AccountServiceDeps,
} from "./service";
import { hashSessionToken } from "./session";
import type {
  AccountRepository,
  ChangePasswordWithSessionInput,
  PublicUser,
  RegisterUserInput,
  RegisterUserResult,
  UserCredentials,
} from "./types";

vi.mock("./password", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./password")>();
  return {
    ...actual,
    hashPassword: vi.fn(actual.hashPassword),
    verifyPassword: vi.fn(actual.verifyPassword),
  };
});

const NOW = new Date("2026-12-30T12:00:00.000Z");
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const PASSWORD = "Password123";
const IP = "203.0.113.10";

interface StoredUser {
  user: PublicUser;
  usernameKey: string;
  passwordHash: string;
}

class InMemoryAccountRepository implements AccountRepository {
  usersById = new Map<string, StoredUser>();
  usersByKey = new Map<string, StoredUser>();
  sessions = new Map<string, { userId: string; expiresAt: Date }>();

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
    if (!session) return null;
    if (session.expiresAt.getTime() <= now.getTime()) return null;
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

  async seedUser(username: string, password = PASSWORD, passwordHash?: string): Promise<PublicUser> {
    const hash = passwordHash ?? (await hashPassword(password));
    const user = { id: randomUUID(), username };
    const record = { user, usernameKey: username.toLowerCase(), passwordHash: hash };
    this.usersById.set(user.id, record);
    this.usersByKey.set(record.usernameKey, record);
    return user;
  }
}

function makeDeps(
  repository: AccountRepository,
  overrides: Partial<AccountServiceDeps> = {},
): AccountServiceDeps {
  return {
    repository,
    registerLimiter: createMemoryRateLimiter(REGISTER_RATE_LIMIT),
    loginLimiter: createMemoryRateLimiter(LOGIN_RATE_LIMIT),
    passwordLimiter: createMemoryRateLimiter(PASSWORD_RATE_LIMIT),
    now: () => NOW,
    ...overrides,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("account rate limit policies", () => {
  it("matches the documented limits", () => {
    expect(REGISTER_RATE_LIMIT).toEqual({ limit: 5, windowMs: HOUR_MS });
    expect(LOGIN_RATE_LIMIT).toEqual({ limit: 10, windowMs: 15 * 60 * 1000 });
    expect(PASSWORD_RATE_LIMIT).toEqual({ limit: 5, windowMs: HOUR_MS });
  });
});

describe("registerAccount", () => {
  it("creates a user with a scrypt hash and a hashed 30-day session", async () => {
    const repo = new InMemoryAccountRepository();
    const result = await registerAccount(
      { username: "Steve_1", password: PASSWORD },
      makeDeps(repo),
      { ip: IP },
    );

    expect(result.status).toBe("success");
    if (result.status !== "success") throw new Error("expected success");
    expect(result.user.username).toBe("Steve_1");
    expect(result.expiresAt.getTime()).toBe(NOW.getTime() + 30 * DAY_MS);
    expect(result.sessionToken).toMatch(/^[A-Za-z0-9_-]{43,}$/);
    expect(repo.sessions.has(result.sessionToken)).toBe(false);
    expect(repo.sessions.has(hashSessionToken(result.sessionToken))).toBe(true);

    const stored = repo.usersById.get(result.user.id);
    expect(stored?.passwordHash).toMatch(/^scrypt\$16384\$8\$1\$/);
    expect(stored?.passwordHash).not.toContain(PASSWORD);
    expect(JSON.stringify(result)).not.toContain(PASSWORD);
    expect(JSON.stringify(result)).not.toContain(stored?.passwordHash ?? "missing");
  });

  it("returns field errors for invalid input without creating a user", async () => {
    const repo = new InMemoryAccountRepository();
    const createUser = vi.spyOn(repo, "createUserWithSession");
    const result = await registerAccount(
      { username: "ab", password: "short" },
      makeDeps(repo),
      { ip: IP },
    );

    expect(result.status).toBe("invalid_input");
    if (result.status !== "invalid_input") throw new Error("expected invalid_input");
    expect(result.errors.username).toBeTruthy();
    expect(result.errors.password).toBeTruthy();
    expect(createUser).not.toHaveBeenCalled();
  });

  it("reports a duplicate username case-insensitively", async () => {
    const repo = new InMemoryAccountRepository();
    await repo.seedUser("Alice");

    const result = await registerAccount(
      { username: "ALICE", password: PASSWORD },
      makeDeps(repo),
      { ip: IP },
    );

    expect(result).toEqual({ status: "username_taken", error: expect.any(String) });
    expect(repo.usersByKey.size).toBe(1);
  });

  it("allows only one of two concurrent case-variant registrations", async () => {
    const repo = new InMemoryAccountRepository();
    const deps = makeDeps(repo);

    const results = await Promise.all([
      registerAccount({ username: "Alice", password: PASSWORD }, deps, { ip: IP }),
      registerAccount({ username: "alice", password: PASSWORD }, deps, { ip: IP }),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual([
      "success",
      "username_taken",
    ]);
    expect(repo.usersByKey.size).toBe(1);
  });

  it("rate limits after five attempts per IP and counts invalid attempts", async () => {
    const repo = new InMemoryAccountRepository();
    const deps = makeDeps(repo);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const result = await registerAccount({ username: "", password: "" }, deps, { ip: IP });
      expect(result.status).toBe("invalid_input");
    }

    const limited = await registerAccount(
      { username: "Alice", password: PASSWORD },
      deps,
      { ip: IP },
    );
    expect(limited).toEqual({
      status: "rate_limited",
      error: expect.any(String),
      retryAfterSeconds: 3600,
    });

    const otherIp = await registerAccount(
      { username: "Alice", password: PASSWORD },
      deps,
      { ip: "203.0.113.11" },
    );
    expect(otherIp.status).toBe("success");
  });

  it("maps repository failures to unavailable without leaking secrets", async () => {
    const repo = new InMemoryAccountRepository();
    vi.spyOn(repo, "createUserWithSession").mockRejectedValue(new Error("db down"));
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const result = await registerAccount(
      { username: "Alice", password: PASSWORD },
      makeDeps(repo),
      { ip: IP },
    );

    expect(result).toEqual({ status: "unavailable", error: expect.any(String) });
    expect(repo.usersByKey.size).toBe(0);
    expect(repo.sessions.size).toBe(0);
    expect(consoleError).toHaveBeenCalled();
    const logged = consoleError.mock.calls.flat().map(String).join(" ");
    expect(logged).not.toContain(PASSWORD);
    expect(logged).not.toContain("scrypt$");
    expect(JSON.stringify(result)).not.toContain(PASSWORD);
  });
});

describe("loginAccount", () => {
  it("logs in case-insensitively and creates a new session", async () => {
    const repo = new InMemoryAccountRepository();
    const user = await repo.seedUser("Alice");

    const result = await loginAccount(
      { username: "ALICE", password: PASSWORD },
      makeDeps(repo),
      { ip: IP },
    );

    expect(result.status).toBe("success");
    if (result.status !== "success") throw new Error("expected success");
    expect(result.user).toEqual(user);
    expect(result.expiresAt.getTime()).toBe(NOW.getTime() + 30 * DAY_MS);
    expect(repo.sessions.has(hashSessionToken(result.sessionToken))).toBe(true);
    expect(JSON.stringify(result)).not.toContain(PASSWORD);
  });

  it("returns a generic error for a wrong password", async () => {
    const repo = new InMemoryAccountRepository();
    await repo.seedUser("Alice");

    const result = await loginAccount(
      { username: "Alice", password: "WrongPass123" },
      makeDeps(repo),
      { ip: IP },
    );

    expect(result).toEqual({
      status: "invalid_credentials",
      error: "Неверный юзернейм или пароль.",
    });
  });

  it("runs a dummy scrypt verification for unknown usernames", async () => {
    const repo = new InMemoryAccountRepository();
    const verifyMock = vi.mocked(verifyPassword);
    verifyMock.mockClear();

    const result = await loginAccount(
      { username: "nobody", password: PASSWORD },
      makeDeps(repo),
      { ip: IP },
    );

    expect(result).toEqual({
      status: "invalid_credentials",
      error: "Неверный юзернейм или пароль.",
    });
    expect(verifyMock).toHaveBeenCalledTimes(1);
    const [, storedHash] = verifyMock.mock.calls[0];
    expect(storedHash).toMatch(/^scrypt\$16384\$8\$1\$/);
    expect(storedHash).not.toContain(PASSWORD);
  });

  it("treats a malformed stored hash as invalid credentials instead of throwing", async () => {
    const repo = new InMemoryAccountRepository();
    await repo.seedUser("Alice", PASSWORD, "not-a-valid-hash");

    const result = await loginAccount(
      { username: "Alice", password: PASSWORD },
      makeDeps(repo),
      { ip: IP },
    );

    expect(result).toEqual({
      status: "invalid_credentials",
      error: "Неверный юзернейм или пароль.",
    });
  });

  it("returns field errors for invalid input", async () => {
    const repo = new InMemoryAccountRepository();
    const find = vi.spyOn(repo, "findCredentialsByUsernameKey");
    const result = await loginAccount({ username: "", password: "" }, makeDeps(repo), { ip: IP });

    expect(result.status).toBe("invalid_input");
    expect(find).not.toHaveBeenCalled();
  });

  it("rate limits after ten attempts per IP and counts invalid attempts", async () => {
    const repo = new InMemoryAccountRepository();
    await repo.seedUser("Alice");
    const deps = makeDeps(repo);
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const result = await loginAccount({ username: "", password: "" }, deps, { ip: IP });
      expect(result.status).toBe("invalid_input");
    }

    const limited = await loginAccount(
      { username: "Alice", password: PASSWORD },
      deps,
      { ip: IP },
    );
    expect(limited).toEqual({
      status: "rate_limited",
      error: expect.any(String),
      retryAfterSeconds: 900,
    });

    const otherIp = await loginAccount(
      { username: "Alice", password: PASSWORD },
      deps,
      { ip: "203.0.113.11" },
    );
    expect(otherIp.status).toBe("success");
  });

  it("maps repository failures to unavailable without leaking secrets", async () => {
    const repo = new InMemoryAccountRepository();
    vi.spyOn(repo, "findCredentialsByUsernameKey").mockRejectedValue(new Error("db down"));
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const result = await loginAccount(
      { username: "Alice", password: PASSWORD },
      makeDeps(repo),
      { ip: IP },
    );

    expect(result).toEqual({ status: "unavailable", error: expect.any(String) });
    expect(consoleError).toHaveBeenCalled();
    expect(consoleError.mock.calls.flat().map(String).join(" ")).not.toContain(PASSWORD);
  });

  it("deletes expired sessions after a successful login", async () => {
    const repo = new InMemoryAccountRepository();
    const user = await repo.seedUser("Alice");
    const expiredHash = hashSessionToken("expired-token");
    repo.sessions.set(expiredHash, {
      userId: user.id,
      expiresAt: new Date(NOW.getTime() - 1000),
    });
    const cleanup = vi.spyOn(repo, "deleteExpiredSessions");

    const result = await loginAccount(
      { username: "Alice", password: PASSWORD },
      makeDeps(repo),
      { ip: IP },
    );

    expect(result.status).toBe("success");
    expect(cleanup).toHaveBeenCalledWith(NOW);
    expect(repo.sessions.has(expiredHash)).toBe(false);
    if (result.status === "success") {
      expect(repo.sessions.has(hashSessionToken(result.sessionToken))).toBe(true);
    }
  });

  it("keeps login working when expired-session cleanup fails", async () => {
    const repo = new InMemoryAccountRepository();
    await repo.seedUser("Alice");
    vi.spyOn(repo, "deleteExpiredSessions").mockRejectedValue(new Error("cleanup down"));
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const result = await loginAccount(
      { username: "Alice", password: PASSWORD },
      makeDeps(repo),
      { ip: IP },
    );

    expect(result.status).toBe("success");
    expect(consoleError).toHaveBeenCalled();
  });
});

describe("changeAccountPassword", () => {
  it("rejects a wrong current password with a field error", async () => {
    const repo = new InMemoryAccountRepository();
    const user = await repo.seedUser("Alice");

    const result = await changeAccountPassword(
      user.id,
      { currentPassword: "WrongPass123", newPassword: "NewPass123" },
      makeDeps(repo),
    );

    expect(result.status).toBe("invalid_input");
    if (result.status !== "invalid_input") throw new Error("expected invalid_input");
    expect(result.errors.currentPassword).toBeTruthy();
    expect(await loginAccount({ username: "Alice", password: PASSWORD }, makeDeps(repo), { ip: IP })).toMatchObject({
      status: "success",
    });
  });

  it("changes the password, revokes old sessions, and returns a working new session", async () => {
    const repo = new InMemoryAccountRepository();
    const deps = makeDeps(repo);
    const registered = await registerAccount(
      { username: "Alice", password: "OldPass123" },
      deps,
      { ip: IP },
    );
    if (registered.status !== "success") throw new Error("expected registration success");
    expect(await resolveAccountSession(registered.sessionToken, deps)).toEqual(registered.user);

    const changed = await changeAccountPassword(
      registered.user.id,
      { currentPassword: "OldPass123", newPassword: "NewPass123" },
      deps,
    );

    expect(changed.status).toBe("success");
    if (changed.status !== "success") throw new Error("expected success");
    expect(changed.sessionToken).not.toBe(registered.sessionToken);
    expect(changed.expiresAt.getTime()).toBe(NOW.getTime() + 30 * DAY_MS);
    expect(await resolveAccountSession(registered.sessionToken, deps)).toBeNull();
    expect(await resolveAccountSession(changed.sessionToken, deps)).toEqual(registered.user);

    const oldLogin = await loginAccount(
      { username: "Alice", password: "OldPass123" },
      deps,
      { ip: "203.0.113.11" },
    );
    expect(oldLogin.status).toBe("invalid_credentials");
    const newLogin = await loginAccount(
      { username: "Alice", password: "NewPass123" },
      deps,
      { ip: "203.0.113.12" },
    );
    expect(newLogin.status).toBe("success");
  });

  it("validates new password input", async () => {
    const repo = new InMemoryAccountRepository();
    const user = await repo.seedUser("Alice");

    const result = await changeAccountPassword(
      user.id,
      { currentPassword: PASSWORD, newPassword: "short" },
      makeDeps(repo),
    );

    expect(result.status).toBe("invalid_input");
    if (result.status !== "invalid_input") throw new Error("expected invalid_input");
    expect(result.errors.newPassword).toBeTruthy();
  });

  it("rate limits after five attempts per user id", async () => {
    const repo = new InMemoryAccountRepository();
    const user = await repo.seedUser("Alice");
    const deps = makeDeps(repo);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const result = await changeAccountPassword(
        user.id,
        { currentPassword: "WrongPass123", newPassword: "NewPass123" },
        deps,
      );
      expect(result.status).toBe("invalid_input");
    }

    const limited = await changeAccountPassword(
      user.id,
      { currentPassword: PASSWORD, newPassword: "NewPass123" },
      deps,
    );
    expect(limited).toEqual({
      status: "rate_limited",
      error: expect.any(String),
      retryAfterSeconds: 3600,
    });
  });

  it("maps repository failures to unavailable without leaking passwords", async () => {
    const repo = new InMemoryAccountRepository();
    const user = await repo.seedUser("Alice");
    vi.spyOn(repo, "changePasswordWithSession").mockRejectedValue(new Error("db down"));
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const result = await changeAccountPassword(
      user.id,
      { currentPassword: PASSWORD, newPassword: "NewPass123" },
      makeDeps(repo),
    );

    expect(result).toEqual({ status: "unavailable", error: expect.any(String) });
    expect(await verifyPassword(PASSWORD, repo.usersById.get(user.id)?.passwordHash ?? "")).toBe(true);
    expect(consoleError).toHaveBeenCalled();
    const logged = consoleError.mock.calls.flat().map(String).join(" ");
    expect(logged).not.toContain(PASSWORD);
    expect(logged).not.toContain("NewPass123");
    expect(logged).not.toContain("scrypt$");
  });
});

describe("logoutAccount", () => {
  it("deletes the session identified by the hashed token", async () => {
    const repo = new InMemoryAccountRepository();
    const deps = makeDeps(repo);
    const registered = await registerAccount(
      { username: "Alice", password: PASSWORD },
      deps,
      { ip: IP },
    );
    if (registered.status !== "success") throw new Error("expected success");

    await logoutAccount(registered.sessionToken, { repository: repo });

    expect(repo.sessions.has(hashSessionToken(registered.sessionToken))).toBe(false);
    expect(await resolveAccountSession(registered.sessionToken, deps)).toBeNull();
  });

  it("does nothing when the token is missing", async () => {
    const repo = new InMemoryAccountRepository();
    const deleteSession = vi.spyOn(repo, "deleteSession");
    await logoutAccount(null, { repository: repo });
    await logoutAccount(undefined, { repository: repo });
    await logoutAccount("", { repository: repo });
    expect(deleteSession).not.toHaveBeenCalled();
  });
});

describe("resolveAccountSession", () => {
  it("returns the user for a valid session and hashes the token before lookup", async () => {
    const repo = new InMemoryAccountRepository();
    const user = await repo.seedUser("Alice");
    const token = "raw-session-token-value";
    await repo.createSession(hashSessionToken(token), user.id, new Date(NOW.getTime() + DAY_MS));
    const find = vi.spyOn(repo, "findUserBySessionTokenHash");

    const resolved = await resolveAccountSession(token, { repository: repo, now: () => NOW });

    expect(resolved).toEqual(user);
    expect(find).toHaveBeenCalledWith(hashSessionToken(token), NOW);
  });

  it("returns null without querying the repository for missing tokens", async () => {
    const repo = new InMemoryAccountRepository();
    const find = vi.spyOn(repo, "findUserBySessionTokenHash");
    expect(await resolveAccountSession(null, { repository: repo, now: () => NOW })).toBeNull();
    expect(await resolveAccountSession(undefined, { repository: repo, now: () => NOW })).toBeNull();
    expect(await resolveAccountSession("", { repository: repo, now: () => NOW })).toBeNull();
    expect(find).not.toHaveBeenCalled();
  });

  it("rejects expired sessions", async () => {
    const repo = new InMemoryAccountRepository();
    const user = await repo.seedUser("Alice");
    const token = "expired-session-token";
    const expiresAt = new Date(NOW.getTime() + DAY_MS);
    await repo.createSession(hashSessionToken(token), user.id, expiresAt);

    const atExpiry = new Date(expiresAt.getTime());
    expect(await resolveAccountSession(token, { repository: repo, now: () => atExpiry })).toBeNull();
    expect(await resolveAccountSession(token, { repository: repo, now: () => NOW })).toEqual(user);
  });

  it("propagates repository errors", async () => {
    const repo = new InMemoryAccountRepository();
    vi.spyOn(repo, "findUserBySessionTokenHash").mockRejectedValue(new Error("db down"));
    await expect(
      resolveAccountSession("token", { repository: repo, now: () => NOW }),
    ).rejects.toThrow("db down");
  });
});
