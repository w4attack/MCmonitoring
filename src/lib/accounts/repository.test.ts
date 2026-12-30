import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAccountRepository } from "@/lib/accounts/repository";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const USER = { id: USER_ID, username: "Steve_01" };

function chain(result: unknown) {
  const builder: Record<string, unknown> = {};
  for (const method of ["select", "eq", "gt", "lte", "insert", "update", "delete"]) {
    builder[method] = vi.fn(() => builder);
  }
  builder.then = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  builder.single = vi.fn(async () => result);
  builder.maybeSingle = vi.fn(async () => result);
  return builder;
}

function clientWith(builder: unknown) {
  const from = vi.fn(() => builder);
  return { client: { from } as unknown as SupabaseClient, from, builder: builder as Record<string, unknown> };
}

function rpcClient(result: unknown) {
  const rpc = vi.fn(async () => result);
  return { client: { rpc } as unknown as SupabaseClient, rpc };
}

const EXPIRES_AT = new Date("2027-01-29T12:00:00.000Z");

describe("createSupabaseAccountRepository createUserWithSession", () => {
  it("calls register_account with account and session fields atomically", async () => {
    const { client, rpc } = rpcClient({ data: [USER], error: null });
    const repository = createSupabaseAccountRepository(client);

    await expect(
      repository.createUserWithSession({
        username: "Steve_01",
        usernameKey: "steve_01",
        passwordHash: "scrypt$hash",
        tokenHash: "token-hash",
        expiresAt: EXPIRES_AT,
      }),
    ).resolves.toEqual({ outcome: "created", user: USER });

    expect(rpc).toHaveBeenCalledWith("register_account", {
      p_username: "Steve_01",
      p_username_key: "steve_01",
      p_password_hash: "scrypt$hash",
      p_token_hash: "token-hash",
      p_expires_at: EXPIRES_AT.toISOString(),
    });
  });

  it("maps unique violation 23505 to username_taken", async () => {
    const { client } = rpcClient({
      data: null,
      error: {
        code: "23505",
        message: 'duplicate key value violates unique constraint "user_accounts_username_key_key"',
        details: null,
      },
    });

    await expect(
      createSupabaseAccountRepository(client).createUserWithSession({
        username: "Steve_01",
        usernameKey: "steve_01",
        passwordHash: "scrypt$hash",
        tokenHash: "token-hash",
        expiresAt: EXPIRES_AT,
      }),
    ).resolves.toEqual({ outcome: "username_taken" });
  });

  it("throws contextual errors for other database errors, invalid responses and thrown errors", async () => {
    const failed = rpcClient({ data: null, error: { code: "42501", message: "permission denied" } }).client;
    await expect(
      createSupabaseAccountRepository(failed).createUserWithSession({
        username: "Steve_01",
        usernameKey: "steve_01",
        passwordHash: "scrypt$hash",
        tokenHash: "token-hash",
        expiresAt: EXPIRES_AT,
      }),
    ).rejects.toThrow("accountRepository: createUserWithSession: permission denied");

    const invalid = rpcClient({ data: [], error: null }).client;
    await expect(
      createSupabaseAccountRepository(invalid).createUserWithSession({
        username: "Steve_01",
        usernameKey: "steve_01",
        passwordHash: "scrypt$hash",
        tokenHash: "token-hash",
        expiresAt: EXPIRES_AT,
      }),
    ).rejects.toThrow("accountRepository: createUserWithSession: invalid response");

    const throwingClient = {
      rpc: vi.fn(() => {
        throw new Error("connection lost");
      }),
    } as unknown as SupabaseClient;
    await expect(
      createSupabaseAccountRepository(throwingClient).createUserWithSession({
        username: "Steve_01",
        usernameKey: "steve_01",
        passwordHash: "scrypt$hash",
        tokenHash: "token-hash",
        expiresAt: EXPIRES_AT,
      }),
    ).rejects.toThrow("accountRepository: createUserWithSession: connection lost");
  });
});

describe("createSupabaseAccountRepository changePasswordWithSession", () => {
  it("calls change_account_password and maps the updated flag", async () => {
    const updated = rpcClient({ data: [{ updated: true }], error: null });
    await expect(
      createSupabaseAccountRepository(updated.client).changePasswordWithSession({
        userId: USER_ID,
        passwordHash: "scrypt$new",
        tokenHash: "new-token-hash",
        expiresAt: EXPIRES_AT,
      }),
    ).resolves.toBe(true);
    expect(updated.rpc).toHaveBeenCalledWith("change_account_password", {
      p_user_id: USER_ID,
      p_password_hash: "scrypt$new",
      p_token_hash: "new-token-hash",
      p_expires_at: EXPIRES_AT.toISOString(),
    });

    const missing = rpcClient({ data: [{ updated: false }], error: null });
    await expect(
      createSupabaseAccountRepository(missing.client).changePasswordWithSession({
        userId: USER_ID,
        passwordHash: "scrypt$new",
        tokenHash: "new-token-hash",
        expiresAt: EXPIRES_AT,
      }),
    ).resolves.toBe(false);

    const scalar = rpcClient({ data: true, error: null });
    await expect(
      createSupabaseAccountRepository(scalar.client).changePasswordWithSession({
        userId: USER_ID,
        passwordHash: "scrypt$new",
        tokenHash: "new-token-hash",
        expiresAt: EXPIRES_AT,
      }),
    ).resolves.toBe(true);
  });

  it("throws contextual errors when the RPC fails or returns an invalid shape", async () => {
    const failed = rpcClient({ data: null, error: { message: "write failed" } }).client;
    await expect(
      createSupabaseAccountRepository(failed).changePasswordWithSession({
        userId: USER_ID,
        passwordHash: "scrypt$new",
        tokenHash: "new-token-hash",
        expiresAt: EXPIRES_AT,
      }),
    ).rejects.toThrow("accountRepository: changePasswordWithSession: write failed");

    const invalid = rpcClient({ data: [{ updated: "yes" }], error: null }).client;
    await expect(
      createSupabaseAccountRepository(invalid).changePasswordWithSession({
        userId: USER_ID,
        passwordHash: "scrypt$new",
        tokenHash: "new-token-hash",
        expiresAt: EXPIRES_AT,
      }),
    ).rejects.toThrow("accountRepository: changePasswordWithSession: invalid response");
  });
});

describe("createSupabaseAccountRepository credential lookups", () => {
  it("finds credentials by username key", async () => {
    const builder = chain({
      data: { id: USER_ID, username: "Steve_01", password_hash: "scrypt$hash" },
      error: null,
    });
    const { client, from, builder: b } = clientWith(builder);

    await expect(
      createSupabaseAccountRepository(client).findCredentialsByUsernameKey("steve_01"),
    ).resolves.toEqual({ user: USER, passwordHash: "scrypt$hash" });

    expect(from).toHaveBeenCalledWith("user_accounts");
    expect(b.select).toHaveBeenCalledWith("id, username, password_hash");
    expect(b.eq).toHaveBeenCalledWith("username_key", "steve_01");
  });

  it("returns null for missing credentials and by-id lookups", async () => {
    const missing = clientWith(chain({ data: null, error: null })).client;
    await expect(
      createSupabaseAccountRepository(missing).findCredentialsByUsernameKey("nobody"),
    ).resolves.toBeNull();

    const builder = chain({
      data: { id: USER_ID, username: "Steve_01", password_hash: "scrypt$hash" },
      error: null,
    });
    const { client, builder: b } = clientWith(builder);
    await expect(
      createSupabaseAccountRepository(client).findCredentialsByUserId(USER_ID),
    ).resolves.toEqual({ user: USER, passwordHash: "scrypt$hash" });
    expect(b.eq).toHaveBeenCalledWith("id", USER_ID);

    const missingById = clientWith(chain({ data: null, error: null })).client;
    await expect(
      createSupabaseAccountRepository(missingById).findCredentialsByUserId(USER_ID),
    ).resolves.toBeNull();
  });

  it("throws contextual errors for credential lookup failures", async () => {
    const failed = clientWith(chain({ data: null, error: { message: "db down" } })).client;
    const repository = createSupabaseAccountRepository(failed);
    await expect(repository.findCredentialsByUsernameKey("steve_01")).rejects.toThrow(
      "accountRepository: findCredentialsByUsernameKey: db down",
    );
    await expect(repository.findCredentialsByUserId(USER_ID)).rejects.toThrow(
      "accountRepository: findCredentialsByUserId: db down",
    );
  });
});

describe("createSupabaseAccountRepository sessions", () => {
  it("creates a session with an ISO expiry timestamp", async () => {
    const builder = chain({ error: null });
    const { client, from, builder: b } = clientWith(builder);
    const expiresAt = new Date("2027-01-29T12:00:00.000Z");

    await expect(
      createSupabaseAccountRepository(client).createSession("token-hash", USER_ID, expiresAt),
    ).resolves.toBeUndefined();

    expect(from).toHaveBeenCalledWith("user_sessions");
    expect(b.insert).toHaveBeenCalledWith({
      token_hash: "token-hash",
      user_id: USER_ID,
      expires_at: expiresAt.toISOString(),
    });
  });

  it("finds a user by session token hash with expiry filtering and joins user_accounts", async () => {
    const builder = chain({ data: { user_accounts: { id: USER_ID, username: "Steve_01" } }, error: null });
    const { client, from, builder: b } = clientWith(builder);
    const now = new Date("2026-12-30T12:00:00.000Z");

    await expect(
      createSupabaseAccountRepository(client).findUserBySessionTokenHash("token-hash", now),
    ).resolves.toEqual(USER);

    expect(from).toHaveBeenCalledWith("user_sessions");
    expect(b.select).toHaveBeenCalledWith("user_accounts(id, username)");
    expect(b.eq).toHaveBeenCalledWith("token_hash", "token-hash");
    expect(b.gt).toHaveBeenCalledWith("expires_at", now.toISOString());
  });

  it("maps array-shaped relation rows deterministically and handles missing relations", async () => {
    const arrayBuilder = chain({
      data: { user_accounts: [{ id: USER_ID, username: "Steve_01" }] },
      error: null,
    });
    const arrayClient = clientWith(arrayBuilder).client;
    await expect(
      createSupabaseAccountRepository(arrayClient).findUserBySessionTokenHash(
        "token-hash",
        new Date("2026-12-30T12:00:00.000Z"),
      ),
    ).resolves.toEqual(USER);

    const missingRelation = clientWith(chain({ data: { user_accounts: null }, error: null })).client;
    await expect(
      createSupabaseAccountRepository(missingRelation).findUserBySessionTokenHash(
        "token-hash",
        new Date("2026-12-30T12:00:00.000Z"),
      ),
    ).resolves.toBeNull();
  });

  it("returns null for missing or expired session rows", async () => {
    const expired = clientWith(chain({ data: null, error: null }));
    const now = new Date("2026-12-30T12:00:00.000Z");

    await expect(
      createSupabaseAccountRepository(expired.client).findUserBySessionTokenHash(
        "expired-token-hash",
        now,
      ),
    ).resolves.toBeNull();
    expect(expired.builder.gt).toHaveBeenCalledWith("expires_at", now.toISOString());
  });

  it("throws contextual errors when session lookup or creation fails", async () => {
    const failed = clientWith(chain({ data: null, error: { message: "session down" } })).client;
    const repository = createSupabaseAccountRepository(failed);
    await expect(
      repository.findUserBySessionTokenHash("token-hash", new Date("2026-12-30T12:00:00.000Z")),
    ).rejects.toThrow("accountRepository: findUserBySessionTokenHash: session down");
    await expect(
      repository.createSession("token-hash", USER_ID, new Date("2027-01-29T12:00:00.000Z")),
    ).rejects.toThrow("accountRepository: createSession: session down");
  });

  it("deletes a single session", async () => {
    const single = clientWith(chain({ error: null }));
    await expect(
      createSupabaseAccountRepository(single.client).deleteSession("token-hash"),
    ).resolves.toBeUndefined();
    expect(single.from).toHaveBeenCalledWith("user_sessions");
    expect(single.builder.delete).toHaveBeenCalled();
    expect(single.builder.eq).toHaveBeenCalledWith("token_hash", "token-hash");

    const failed = clientWith(chain({ error: { message: "delete failed" } })).client;
    const repository = createSupabaseAccountRepository(failed);
    await expect(repository.deleteSession("token-hash")).rejects.toThrow(
      "accountRepository: deleteSession: delete failed",
    );
  });

  it("deletes expired sessions up to the given time", async () => {
    const builder = chain({ error: null });
    const { client, from, builder: b } = clientWith(builder);
    const now = new Date("2026-12-30T12:00:00.000Z");

    await expect(
      createSupabaseAccountRepository(client).deleteExpiredSessions(now),
    ).resolves.toBeUndefined();
    expect(from).toHaveBeenCalledWith("user_sessions");
    expect(b.delete).toHaveBeenCalled();
    expect(b.lte).toHaveBeenCalledWith("expires_at", now.toISOString());

    const failed = clientWith(chain({ error: { message: "cleanup failed" } })).client;
    await expect(
      createSupabaseAccountRepository(failed).deleteExpiredSessions(now),
    ).rejects.toThrow("accountRepository: deleteExpiredSessions: cleanup failed");
  });

  it("wraps thrown database errors with context for every repository method", async () => {
    const throwingClient = {
      from: vi.fn(() => {
        throw new Error("boom");
      }),
      rpc: vi.fn(() => {
        throw new Error("boom");
      }),
    } as unknown as SupabaseClient;
    const repository = createSupabaseAccountRepository(throwingClient);
    const now = new Date("2026-12-30T12:00:00.000Z");

    const calls: [string, () => Promise<unknown>][] = [
      [
        "createUserWithSession",
        () =>
          repository.createUserWithSession({
            username: "Steve_01",
            usernameKey: "steve_01",
            passwordHash: "scrypt$hash",
            tokenHash: "token-hash",
            expiresAt: EXPIRES_AT,
          }),
      ],
      ["findCredentialsByUsernameKey", () => repository.findCredentialsByUsernameKey("steve_01")],
      ["findCredentialsByUserId", () => repository.findCredentialsByUserId(USER_ID)],
      [
        "changePasswordWithSession",
        () =>
          repository.changePasswordWithSession({
            userId: USER_ID,
            passwordHash: "scrypt$new",
            tokenHash: "new-token-hash",
            expiresAt: EXPIRES_AT,
          }),
      ],
      ["createSession", () => repository.createSession("token-hash", USER_ID, now)],
      ["findUserBySessionTokenHash", () => repository.findUserBySessionTokenHash("token-hash", now)],
      ["deleteSession", () => repository.deleteSession("token-hash")],
      ["deleteExpiredSessions", () => repository.deleteExpiredSessions(now)],
    ];

    for (const [name, call] of calls) {
      await expect(call()).rejects.toThrow(`accountRepository: ${name}: boom`);
    }
  });
});
