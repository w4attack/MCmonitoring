import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createApiV1Repository } from "@/lib/api-v1/repository";

const NOW = new Date("2026-12-28T12:00:00.000Z");
const SERVER_ID = "11111111-1111-4111-8111-111111111111";

const SERVER_ROW = {
  id: SERVER_ID,
  slug: "server-one",
  name: "Server One",
  description: "Описание сервера для API",
  ip: "mc.example.com",
  port: 25565,
  edition: "java",
  tags: ["Выживание"],
  website_url: "https://example.com",
  discord_url: null,
  verified: true,
  featured: false,
  status: "approved",
  created_at: "2026-12-20T10:00:00.000Z",
};

function chain(result: unknown, extra: Record<string, unknown> = {}) {
  const builder: Record<string, unknown> = {};
  for (const method of [
    "select",
    "eq",
    "in",
    "gte",
    "lte",
    "order",
    "limit",
    "range",
  ]) {
    builder[method] = vi.fn(() => builder);
  }
  builder.then = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  Object.assign(builder, extra);
  return builder;
}

function clientWith(
  serversBuilder: unknown,
  checkBuilder?: unknown,
  dailyBuilder?: unknown,
  apiKeysBuilder?: unknown,
) {
  const from = vi.fn((table: string) => {
    if (table === "api_keys") return apiKeysBuilder ?? serversBuilder;
    if (table === "servers") return serversBuilder;
    if (table === "server_checks") return checkBuilder;
    if (table === "server_daily_stats") return dailyBuilder;
    throw new Error(`Unexpected table ${table}`);
  });
  return { client: { from } as unknown as SupabaseClient, from };
}

describe("createApiV1Repository key lookup and usage", () => {
  it("finds an active key by hash and treats revoked or missing keys as invalid", async () => {
    const lookup = (result: unknown) => {
      const builder = chain(result, {
        maybeSingle: vi.fn(async () => result),
      });
      const { client } = clientWith(builder);
      return createApiV1Repository(client).findActiveKeyByHash("hash-1");
    };

    await expect(lookup({ data: { id: "key-1", revoked_at: null }, error: null })).resolves.toEqual({
      id: "key-1",
    });
    await expect(
      lookup({ data: { id: "key-1", revoked_at: "2026-12-28T00:00:00.000Z" }, error: null }),
    ).resolves.toBeNull();
    await expect(lookup({ data: null, error: null })).resolves.toBeNull();
  });

  it("queries api_keys by key_hash and throws on database errors", async () => {
    const okBuilder = chain(
      { data: { id: "key-1", revoked_at: null }, error: null },
      { maybeSingle: vi.fn(async () => ({ data: { id: "key-1", revoked_at: null }, error: null })) },
    );
    const ok = clientWith(okBuilder);
    const repo = createApiV1Repository(ok.client);
    await repo.findActiveKeyByHash("hash-1");
    expect(ok.from).toHaveBeenCalledWith("api_keys");
    expect(okBuilder.select).toHaveBeenCalledWith("id, revoked_at");
    expect(okBuilder.eq).toHaveBeenCalledWith("key_hash", "hash-1");

    const failingBuilder = chain(
      { data: null, error: { message: "db down" } },
      { maybeSingle: vi.fn(async () => ({ data: null, error: { message: "db down" } })) },
    );
    const failing = clientWith(failingBuilder);
    await expect(
      createApiV1Repository(failing.client).findActiveKeyByHash("hash-1"),
    ).rejects.toThrow("findActiveKeyByHash: db down");
  });

  it("increments usage via the atomic RPC and throws on failure", async () => {
    const rpc = vi.fn(async () => ({ data: 1, error: null }));
    const client = { rpc } as unknown as SupabaseClient;
    const repo = createApiV1Repository(client);
    await repo.incrementUsage("key-1", "2026-12-28");
    expect(rpc).toHaveBeenCalledWith("increment_api_usage", {
      p_key_id: "key-1",
      p_day: "2026-12-28",
    });

    const failingRpc = vi.fn(async () => ({ data: null, error: { message: "rpc down" } }));
    const failing = createApiV1Repository({ rpc: failingRpc } as unknown as SupabaseClient);
    await expect(failing.incrementUsage("key-1", "2026-12-28")).rejects.toThrow(
      "incrementApiUsage: rpc down",
    );
  });
});

describe("createApiV1Repository listServers", () => {
  it("queries approved servers with pagination and maps card fields", async () => {
    const serversBuilder = chain({
      data: [SERVER_ROW],
      error: null,
      count: 3,
    });
    const checksBuilder = chain({
      data: [
        {
          server_id: SERVER_ID,
          checked_at: "2026-12-28T11:00:00.000Z",
          online: true,
          players_online: 5,
          players_max: 100,
        },
        {
          server_id: SERVER_ID,
          checked_at: "2026-12-28T11:55:00.000Z",
          online: true,
          players_online: 15,
          players_max: 100,
        },
      ],
      error: null,
    });
    const { client, from } = clientWith(serversBuilder, checksBuilder);
    const repo = createApiV1Repository(client);

    const result = await repo.listServers({ limit: 10, offset: 5, now: NOW });

    expect(from).toHaveBeenCalledWith("servers");
    expect(serversBuilder.select).toHaveBeenCalledWith(
      "id, slug, name, ip, port, edition, description, tags, verified, featured, status, created_at",
      { count: "exact" },
    );
    expect(serversBuilder.eq).toHaveBeenCalledWith("status", "approved");
    expect(serversBuilder.order).toHaveBeenNthCalledWith(1, "featured", { ascending: false });
    expect(serversBuilder.order).toHaveBeenNthCalledWith(2, "created_at", { ascending: false });
    expect(serversBuilder.order).toHaveBeenNthCalledWith(3, "id", { ascending: true });
    expect(serversBuilder.range).toHaveBeenCalledWith(5, 14);
    expect(result).toEqual({
      servers: [
        {
          id: SERVER_ID,
          slug: "server-one",
          name: "Server One",
          ip: "mc.example.com",
          port: 25565,
          edition: "java",
          status: "online",
          playersOnline: 15,
          playersMax: 100,
          tags: ["Выживание"],
          uptime24h: 100,
          avgPlayers24h: 10,
        },
      ],
      pagination: { limit: 10, offset: 5, total: 3 },
    });
  });

  it("returns an empty page without querying checks when no rows match", async () => {
    const serversBuilder = chain({ data: [], error: null, count: 0 });
    const checksBuilder = chain({ data: [], error: null });
    const { client, from } = clientWith(serversBuilder, checksBuilder);
    const result = await createApiV1Repository(client).listServers({
      limit: 50,
      offset: 100,
      now: NOW,
    });
    expect(result).toEqual({
      servers: [],
      pagination: { limit: 50, offset: 100, total: 0 },
    });
    expect(from).not.toHaveBeenCalledWith("server_checks");
  });

  it("throws contextual errors when servers or checks fail", async () => {
    const failingServers = chain({ data: null, error: { message: "servers down" }, count: null });
    const serversClient = clientWith(failingServers).client;
    await expect(
      createApiV1Repository(serversClient).listServers({ limit: 50, offset: 0, now: NOW }),
    ).rejects.toThrow("listApiServers: servers down");

    const okServers = chain({ data: [SERVER_ROW], error: null, count: 1 });
    const failingChecks = chain({ data: null, error: { message: "checks down" } });
    const checksClient = clientWith(okServers, failingChecks).client;
    await expect(
      createApiV1Repository(checksClient).listServers({ limit: 50, offset: 0, now: NOW }),
    ).rejects.toThrow("fetchRecentChecks: checks down");
  });
});

describe("createApiV1Repository getServerBySlug", () => {
  it("returns server details, last check and all three stat periods", async () => {
    const checkRow = {
      checked_at: "2026-12-28T11:55:00.000Z",
      online: true,
      players_online: 15,
      players_max: 100,
      latency_ms: 22,
      version: "Paper 1.21.4",
      motd: "Hello",
    };
    const dayRows = [
      {
        checked_at: "2026-12-28T10:00:00.000Z",
        online: true,
        players_online: 5,
      },
      {
        checked_at: "2026-12-28T11:55:00.000Z",
        online: true,
        players_online: 15,
      },
    ];
    const dailyRows = [
      {
        day: "2026-12-28",
        checks_total: 4,
        checks_online: 4,
        avg_players: 12.3,
        peak_players: 20,
      },
    ];
    const serversBuilder = chain(
      { data: SERVER_ROW, error: null },
      { maybeSingle: vi.fn(async () => ({ data: SERVER_ROW, error: null })) },
    );
    const checkBuilder = chain(
      { data: dayRows, error: null },
      { maybeSingle: vi.fn(async () => ({ data: checkRow, error: null })) },
    );
    const dailyBuilder = chain({ data: dailyRows, error: null });
    const { client, from } = clientWith(serversBuilder, checkBuilder, dailyBuilder);
    const repo = createApiV1Repository(client);

    const result = await repo.getServerBySlug("server-one", NOW);

    expect(result).not.toBeNull();
    expect(result?.server).toEqual({
      id: SERVER_ID,
      slug: "server-one",
      name: "Server One",
      description: "Описание сервера для API",
      ip: "mc.example.com",
      port: 25565,
      edition: "java",
      tags: ["Выживание"],
      websiteUrl: "https://example.com",
      discordUrl: null,
      verified: true,
      featured: false,
      createdAt: "2026-12-20T10:00:00.000Z",
      status: "online",
      playersOnline: 15,
      playersMax: 100,
    });
    expect(result?.lastCheck).toEqual({
      checkedAt: "2026-12-28T11:55:00.000Z",
      online: true,
      playersOnline: 15,
      playersMax: 100,
      latencyMs: 22,
      version: "Paper 1.21.4",
      motd: "Hello",
    });
    expect(result?.stats.day).toMatchObject({
      period: "day",
      summary: {
        uptime: 100,
        avgPlayers: 10,
        peakPlayers: 15,
        checksTotal: 2,
        checksOnline: 2,
      },
    });
    expect(result?.stats.week).toMatchObject({
      period: "week",
      summary: {
        uptime: 100,
        avgPlayers: 12.3,
        peakPlayers: 20,
        checksTotal: 4,
        checksOnline: 4,
      },
    });
    expect(result?.stats.month).toMatchObject({
      period: "month",
      summary: { checksTotal: 4, checksOnline: 4 },
    });
    expect(from).toHaveBeenCalledWith("servers");
    expect(from).toHaveBeenCalledWith("server_checks");
    expect(from).toHaveBeenCalledWith("server_daily_stats");
  });

  it("returns null for a missing or non-approved slug without stats queries", async () => {
    const serversBuilder = chain(
      { data: null, error: null },
      { maybeSingle: vi.fn(async () => ({ data: null, error: null })) },
    );
    const checkBuilder = chain({ data: [], error: null });
    const dailyBuilder = chain({ data: [], error: null });
    const { client, from } = clientWith(serversBuilder, checkBuilder, dailyBuilder);
    const result = await createApiV1Repository(client).getServerBySlug("missing", NOW);
    expect(result).toBeNull();
    expect(from).not.toHaveBeenCalledWith("server_checks");
    expect(from).not.toHaveBeenCalledWith("server_daily_stats");
  });

  it("handles a server with no checks yet", async () => {
    const serversBuilder = chain(
      { data: SERVER_ROW, error: null },
      { maybeSingle: vi.fn(async () => ({ data: SERVER_ROW, error: null })) },
    );
    const checkBuilder = chain(
      { data: [], error: null },
      { maybeSingle: vi.fn(async () => ({ data: null, error: null })) },
    );
    const dailyBuilder = chain({ data: [], error: null });
    const { client } = clientWith(serversBuilder, checkBuilder, dailyBuilder);
    const result = await createApiV1Repository(client).getServerBySlug("server-one", NOW);
    expect(result?.server.status).toBe("unknown");
    expect(result?.server.playersOnline).toBeNull();
    expect(result?.server.playersMax).toBeNull();
    expect(result?.lastCheck).toBeNull();
    expect(result?.stats.day.summary.checksTotal).toBe(0);
  });

  it("throws contextual errors for server and latest-check query failures", async () => {
    const failingServers = chain(
      { data: null, error: { message: "server down" } },
      { maybeSingle: vi.fn(async () => ({ data: null, error: { message: "server down" } })) },
    );
    const { client } = clientWith(failingServers);
    await expect(
      createApiV1Repository(client).getServerBySlug("server-one", NOW),
    ).rejects.toThrow("getApiServer server: server down");

    const okServers = chain(
      { data: SERVER_ROW, error: null },
      { maybeSingle: vi.fn(async () => ({ data: SERVER_ROW, error: null })) },
    );
    const failingCheck = chain(
      { data: [checkRow], error: null },
      { maybeSingle: vi.fn(async () => ({ data: null, error: { message: "check down" } })) },
    );
    const daily = chain({ data: [], error: null });
    const { client: checkClient } = clientWith(okServers, failingCheck, daily);
    await expect(
      createApiV1Repository(checkClient).getServerBySlug("server-one", NOW),
    ).rejects.toThrow("getApiServer check: check down");
  });
});

const checkRow = {
  checked_at: "2026-12-28T11:55:00.000Z",
  online: true,
  players_online: 15,
  players_max: 100,
  latency_ms: 22,
  version: "Paper 1.21.4",
  motd: "Hello",
};
