import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAccountRepository } from "@/lib/accounts/repository";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const USER = { id: USER_ID, username: "Steve_01" };

function chain(result: unknown) {
  const builder: Record<string, unknown> = {};
  for (const method of ["select", "eq", "gt", "insert", "update", "delete"]) {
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

describe("createSupabaseAccountRepository createUser", () => {
  it("inserts normalized account fields and returns the public user", async () => {
    const builder = chain({ data: USER, error: null });
    const { client, from, builder: b } = clientWith(builder);
    const repository = createSupabaseAccountRepository(client);

    await expect(
      repository.createUser({
        username: "Steve_01",
        usernameKey: "steve_01",
        passwordHash: "scrypt$hash",
      }),
    ).resolves.toEqual({ outcome: "created", user: USER });

    expect(from).toHaveBeenCalledWith("user_accounts");
    expect(b.insert).toHaveBeenCalledWith({
      username: "Steve_01",
      username_key: "steve_01",
      password_hash: "scrypt$hash",
    });
    expect(b.select).toHaveBeenCalledWith("id, username");
    expect(b.single).toHaveBeenCalledTimes(1);
  });

  it("maps unique violation 23505 to username_taken", async () => {
    const builder = chain({
      data: null,
      error: {
        code: "23505",
        message: 'duplicate key value violates unique constraint "user_accounts_username_key_key"',
        details: null,
      },
    });
    const { client } = clientWith(builder);

    await expect(
      createSupabaseAccountRepository(client).createUser({
        username: "Steve_01",
        usernameKey: "steve_01",
        passwordHash: "scrypt$hash",
      }),
    ).resolves.toEqual({ outcome: "username_taken" });
  });

  it("throws contextual errors for other database errors and thrown errors", async () => {
    const failed = clientWith(
      chain({ data: null, error: { code: "42501", message: "permission denied" } }),
    ).client;
    await expect(
      createSupabaseAccountRepository(failed).createUser({
        username: "Steve_01",
        usernameKey: "steve_01",
        passwordHash: "scrypt$hash",
      }),
    ).rejects.toThrow("accountRepository: createUser: permission denied");

    const throwingClient = {
      from: vi.fn(() => {
        throw new Error("connection lost");
      }),
    } as unknown as SupabaseClient;
    await expect(
      createSupabaseAccountRepository(throwingClient).createUser({
        username: "Steve_01",
        usernameKey: "steve_01",
        passwordHash: "scrypt$hash",
      }),
    ).rejects.toThrow("accountRepository: createUser: connection lost");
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

describe("createSupabaseAccountRepository password updates", () => {
  it("returns true when a password row is updated and false when missing", async () => {
    const updated = clientWith(chain({ data: { id: USER_ID }, error: null }));
    await expect(
      createSupabaseAccountRepository(updated.client).updatePassword(USER_ID, "scrypt$new"),
    ).resolves.toBe(true);
    expect(updated.builder.update).toHaveBeenCalledWith({ password_hash: "scrypt$new" });
    expect(updated.builder.eq).toHaveBeenCalledWith("id", USER_ID);
    expect(updated.builder.select).toHaveBeenCalledWith("id");

    const missing = clientWith(chain({ data: null, error: null }));
    await expect(
      createSupabaseAccountRepository(missing.client).updatePassword(USER_ID, "scrypt$new"),
    ).resolves.toBe(false);
  });

  it("throws contextual errors when password update fails", async () => {
    const failed = clientWith(chain({ data: null, error: { message: "write failed" } })).client;
    await expect(
      createSupabaseAccountRepository(failed).updatePassword(USER_ID, "scrypt$new"),
    ).rejects.toThrow("accountRepository: updatePassword: write failed");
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

  it("deletes a single session and all sessions for a user", async () => {
    const single = clientWith(chain({ error: null }));
    await expect(
      createSupabaseAccountRepository(single.client).deleteSession("token-hash"),
    ).resolves.toBeUndefined();
    expect(single.from).toHaveBeenCalledWith("user_sessions");
    expect(single.builder.delete).toHaveBeenCalled();
    expect(single.builder.eq).toHaveBeenCalledWith("token_hash", "token-hash");

    const all = clientWith(chain({ error: null }));
    await expect(
      createSupabaseAccountRepository(all.client).deleteSessionsForUser(USER_ID),
    ).resolves.toBeUndefined();
    expect(all.builder.eq).toHaveBeenCalledWith("user_id", USER_ID);

    const failed = clientWith(chain({ error: { message: "delete failed" } })).client;
    const repository = createSupabaseAccountRepository(failed);
    await expect(repository.deleteSession("token-hash")).rejects.toThrow(
      "accountRepository: deleteSession: delete failed",
    );
    await expect(repository.deleteSessionsForUser(USER_ID)).rejects.toThrow(
      "accountRepository: deleteSessionsForUser: delete failed",
    );
  });

  it("wraps thrown database errors with context for every repository method", async () => {
    const throwingClient = {
      from: vi.fn(() => {
        throw new Error("boom");
      }),
    } as unknown as SupabaseClient;
    const repository = createSupabaseAccountRepository(throwingClient);
    const now = new Date("2026-12-30T12:00:00.000Z");

    const calls: [string, () => Promise<unknown>][] = [
      [
        "createUser",
        () =>
          repository.createUser({
            username: "Steve_01",
            usernameKey: "steve_01",
            passwordHash: "scrypt$hash",
          }),
      ],
      ["findCredentialsByUsernameKey", () => repository.findCredentialsByUsernameKey("steve_01")],
      ["findCredentialsByUserId", () => repository.findCredentialsByUserId(USER_ID)],
      ["updatePassword", () => repository.updatePassword(USER_ID, "scrypt$new")],
      ["createSession", () => repository.createSession("token-hash", USER_ID, now)],
      ["findUserBySessionTokenHash", () => repository.findUserBySessionTokenHash("token-hash", now)],
      ["deleteSession", () => repository.deleteSession("token-hash")],
      ["deleteSessionsForUser", () => repository.deleteSessionsForUser(USER_ID)],
    ];

    for (const [name, call] of calls) {
      await expect(call()).rejects.toThrow(`accountRepository: ${name}: boom`);
    }
  });
});
