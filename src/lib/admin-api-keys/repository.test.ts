import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminApiKeysRepository } from "@/lib/admin-api-keys";

const KEY_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_KEY_ID = "22222222-2222-4222-8222-222222222222";
const NOW_ISO = "2026-12-28T12:00:00.000Z";

function chain(result: unknown, extra: Record<string, unknown> = {}) {
  const builder: Record<string, unknown> = {};
  for (const method of ["select", "eq", "in", "order", "limit", "range", "insert", "update", "is"]) {
    builder[method] = vi.fn(() => builder);
  }
  builder.then = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  builder.single = vi.fn(async () => result);
  builder.maybeSingle = vi.fn(async () => result);
  Object.assign(builder, extra);
  return builder;
}

function clientWith(entries: Record<string, unknown[]>) {
  const indexes: Record<string, number> = {};
  const from = vi.fn((table: string) => {
    const list = entries[table];
    if (!list || list.length === 0) throw new Error(`Unexpected table ${table}`);
    const index = indexes[table] ?? 0;
    indexes[table] = index + 1;
    return list[Math.min(index, list.length - 1)];
  });
  return { client: { from } as unknown as SupabaseClient, from };
}

describe("createAdminApiKeysRepository list", () => {
  it("returns keys with summed totals and daily usage sorted as queried", async () => {
    const keysBuilder = chain({
      data: [
        {
          id: KEY_ID,
          label: "Лаунчер",
          key_prefix: "mcm_abcd",
          created_at: "2026-12-27T10:00:00.000Z",
          revoked_at: null,
        },
        {
          id: OTHER_KEY_ID,
          label: "Старый ключ",
          key_prefix: "mcm_efgh",
          created_at: "2026-12-20T10:00:00.000Z",
          revoked_at: "2026-12-25T10:00:00.000Z",
        },
      ],
      error: null,
    });
    const usageBuilder = chain({
      data: [
        { key_id: KEY_ID, day: "2026-12-28", requests: 7 },
        { key_id: OTHER_KEY_ID, day: "2026-12-27", requests: 3 },
        { key_id: KEY_ID, day: "2026-12-27", requests: 2 },
        { key_id: "unknown-key", day: "2026-12-28", requests: 99 },
      ],
      error: null,
    });
    const { client, from } = clientWith({ api_keys: [keysBuilder], api_usage_daily: [usageBuilder] });
    const repo = createAdminApiKeysRepository(client);

    const result = await repo.list();

    expect(from).toHaveBeenCalledWith("api_keys");
    expect(keysBuilder.select).toHaveBeenCalledWith(
      "id, label, key_prefix, created_at, revoked_at",
    );
    expect(keysBuilder.order).toHaveBeenCalledWith("created_at", { ascending: false });
    expect(usageBuilder.select).toHaveBeenCalledWith("key_id, day, requests");
    expect(usageBuilder.order).toHaveBeenCalledWith("day", { ascending: false });
    expect(result).toEqual([
      {
        id: KEY_ID,
        label: "Лаунчер",
        keyPrefix: "mcm_abcd",
        createdAt: "2026-12-27T10:00:00.000Z",
        revokedAt: null,
        totalRequests: 9,
        dailyUsage: [
          { day: "2026-12-28", requests: 7 },
          { day: "2026-12-27", requests: 2 },
        ],
      },
      {
        id: OTHER_KEY_ID,
        label: "Старый ключ",
        keyPrefix: "mcm_efgh",
        createdAt: "2026-12-20T10:00:00.000Z",
        revokedAt: "2026-12-25T10:00:00.000Z",
        totalRequests: 3,
        dailyUsage: [{ day: "2026-12-27", requests: 3 }],
      },
    ]);
  });

  it("returns an empty list without querying usage when there are no keys", async () => {
    const keysBuilder = chain({ data: [], error: null });
    const { client, from } = clientWith({ api_keys: [keysBuilder], api_usage_daily: [] });
    await expect(createAdminApiKeysRepository(client).list()).resolves.toEqual([]);
    expect(from).toHaveBeenCalledTimes(1);
  });

  it("throws contextual errors for keys and usage query failures", async () => {
    const failedKeys = clientWith({
      api_keys: [chain({ data: null, error: { message: "keys down" } })],
      api_usage_daily: [],
    }).client;
    await expect(createAdminApiKeysRepository(failedKeys).list()).rejects.toThrow(
      "listApiKeys: keys down",
    );

    const failedUsage = clientWith({
      api_keys: [
        chain({
          data: [
            {
              id: KEY_ID,
              label: "Лаунчер",
              key_prefix: "mcm_abcd",
              created_at: "2026-12-27T10:00:00.000Z",
              revoked_at: null,
            },
          ],
          error: null,
        }),
      ],
      api_usage_daily: [chain({ data: null, error: { message: "usage down" } })],
    }).client;
    await expect(createAdminApiKeysRepository(failedUsage).list()).rejects.toThrow(
      "listApiKeys usage: usage down",
    );
  });
});

describe("createAdminApiKeysRepository create", () => {
  it("inserts label, prefix and hash and maps the created record", async () => {
    const insertBuilder = chain({
      data: {
        id: KEY_ID,
        label: "Лаунчер",
        key_prefix: "mcm_abcd",
        created_at: "2026-12-28T11:00:00.000Z",
        revoked_at: null,
      },
      error: null,
    });
    const { client, from } = clientWith({ api_keys: [insertBuilder] });
    const result = await createAdminApiKeysRepository(client).create({
      label: "Лаунчер",
      keyPrefix: "mcm_abcd",
      keyHash: "hash-1",
    });

    expect(from).toHaveBeenCalledWith("api_keys");
    expect(insertBuilder.insert).toHaveBeenCalledWith({
      label: "Лаунчер",
      key_prefix: "mcm_abcd",
      key_hash: "hash-1",
    });
    expect(insertBuilder.select).toHaveBeenCalledWith(
      "id, label, key_prefix, created_at, revoked_at",
    );
    expect(result).toEqual({
      id: KEY_ID,
      label: "Лаунчер",
      keyPrefix: "mcm_abcd",
      createdAt: "2026-12-28T11:00:00.000Z",
      revokedAt: null,
      totalRequests: 0,
      dailyUsage: [],
    });
  });

  it("throws a contextual error when insert fails", async () => {
    const insertBuilder = chain({ data: null, error: { message: "insert down" } });
    const { client } = clientWith({ api_keys: [insertBuilder] });
    await expect(
      createAdminApiKeysRepository(client).create({
        label: "Лаунчер",
        keyPrefix: "mcm_abcd",
        keyHash: "hash-1",
      }),
    ).rejects.toThrow("createApiKey: insert down");
  });
});

describe("createAdminApiKeysRepository revoke", () => {
  it("returns not_found when the key does not exist", async () => {
    const lookup = chain({ data: null, error: null });
    const { client } = clientWith({ api_keys: [lookup] });
    await expect(createAdminApiKeysRepository(client).revoke(KEY_ID, NOW_ISO)).resolves.toBe(
      "not_found",
    );
    expect(lookup.update).not.toHaveBeenCalled();
  });

  it("returns already_revoked without updating a revoked key", async () => {
    const lookup = chain({ data: { id: KEY_ID, revoked_at: "2026-12-01T00:00:00.000Z" }, error: null });
    const { client } = clientWith({ api_keys: [lookup] });
    await expect(createAdminApiKeysRepository(client).revoke(KEY_ID, NOW_ISO)).resolves.toBe(
      "already_revoked",
    );
    expect(lookup.update).not.toHaveBeenCalled();
  });

  it("updates an active key with revoked_at and returns ok", async () => {
    const lookup = chain({ data: { id: KEY_ID, revoked_at: null }, error: null });
    const update = chain({ data: [{ id: KEY_ID }], error: null });
    const { client, from } = clientWith({ api_keys: [lookup, update] });
    await expect(createAdminApiKeysRepository(client).revoke(KEY_ID, NOW_ISO)).resolves.toBe("ok");

    expect(from).toHaveBeenCalledWith("api_keys");
    expect(lookup.select).toHaveBeenCalledWith("id, revoked_at");
    expect(lookup.eq).toHaveBeenCalledWith("id", KEY_ID);
    expect(update.update).toHaveBeenCalledWith({ revoked_at: NOW_ISO });
    expect(update.eq).toHaveBeenCalledWith("id", KEY_ID);
    expect(update.is).toHaveBeenCalledWith("revoked_at", null);
  });

  it("returns already_revoked when the conditional update matches nothing", async () => {
    const lookup = chain({ data: { id: KEY_ID, revoked_at: null }, error: null });
    const update = chain({ data: [], error: null });
    const { client } = clientWith({ api_keys: [lookup, update] });
    await expect(createAdminApiKeysRepository(client).revoke(KEY_ID, NOW_ISO)).resolves.toBe(
      "already_revoked",
    );
  });

  it("throws contextual errors for lookup and update failures", async () => {
    const failedLookup = clientWith({
      api_keys: [chain({ data: null, error: { message: "lookup down" } })],
    }).client;
    await expect(createAdminApiKeysRepository(failedLookup).revoke(KEY_ID, NOW_ISO)).rejects.toThrow(
      "revokeApiKey lookup: lookup down",
    );

    const failedUpdate = clientWith({
      api_keys: [
        chain({ data: { id: KEY_ID, revoked_at: null }, error: null }),
        chain({ data: null, error: { message: "update down" } }),
      ],
    }).client;
    await expect(createAdminApiKeysRepository(failedUpdate).revoke(KEY_ID, NOW_ISO)).rejects.toThrow(
      "revokeApiKey update: update down",
    );
  });
});
