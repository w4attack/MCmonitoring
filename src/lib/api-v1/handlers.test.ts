import { afterEach, describe, expect, it, vi } from "vitest";
import { hashApiKey } from "@/lib/api-keys";
import {
  API_RATE_LIMIT,
  handleGetServer,
  handleListServers,
  preflightResponse,
} from "@/lib/api-v1";
import { createMemoryRateLimiter } from "@/lib/rate-limit/limiter";
import type {
  ApiServerDetailResult,
  ApiServerListResult,
  ApiV1Repository,
} from "@/lib/api-v1";

const NOW = new Date("2026-12-28T23:30:00.000Z");
const KEY = "mcm_test_secret_key";
const KEY_RECORD = { id: "key-1" };

const LIST_RESULT: ApiServerListResult = {
  servers: [
    {
      id: "server-1",
      slug: "server-one",
      name: "Server One",
      ip: "mc.example.com",
      port: 25565,
      edition: "java",
      status: "online",
      playersOnline: 5,
      playersMax: 100,
      tags: ["Выживание"],
      uptime24h: 100,
      avgPlayers24h: 12.3,
    },
  ],
  pagination: { limit: 50, offset: 0, total: 1 },
};

const DETAIL_RESULT: ApiServerDetailResult = {
  server: {
    id: "server-1",
    slug: "server-one",
    name: "Server One",
    description: "Описание сервера",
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
    playersOnline: 5,
    playersMax: 100,
  },
  lastCheck: {
    checkedAt: "2026-12-28T23:25:00.000Z",
    online: true,
    playersOnline: 5,
    playersMax: 100,
    latencyMs: 25,
    version: "Paper 1.21.4",
    motd: "Hello",
  },
  stats: {
    day: {
      period: "day",
      buckets: [],
      summary: { uptime: 100, avgPlayers: 12.3, peakPlayers: 20, checksTotal: 2, checksOnline: 2 },
    },
    week: {
      period: "week",
      buckets: [],
      summary: { uptime: 100, avgPlayers: 12.3, peakPlayers: 20, checksTotal: 4, checksOnline: 4 },
    },
    month: {
      period: "month",
      buckets: [],
      summary: { uptime: 99.9, avgPlayers: 12.3, peakPlayers: 20, checksTotal: 40, checksOnline: 40 },
    },
  },
};

function fakeRepository(overrides: Partial<ApiV1Repository> = {}): ApiV1Repository {
  return {
    findActiveKeyByHash: vi.fn(async () => KEY_RECORD),
    listServers: vi.fn(async () => LIST_RESULT),
    getServerBySlug: vi.fn(async () => DETAIL_RESULT),
    incrementUsage: vi.fn(async () => undefined),
    ...overrides,
  };
}

function makeDeps(
  repo: ApiV1Repository = fakeRepository(),
  overrides: Partial<Parameters<typeof handleListServers>[1]> = {},
) {
  return {
    repo,
    deps: {
      createRepository: () => repo,
      now: () => NOW,
      ...overrides,
    },
  };
}

function getRequest(path: string, key: string | null = KEY): Request {
  const headers: Record<string, string> = {};
  if (key !== null) headers["x-api-key"] = key;
  return new Request(`http://localhost${path}`, { method: "GET", headers });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("preflightResponse", () => {
  it("returns 204 with cross-origin GET headers", () => {
    const response = preflightResponse();
    expect(response.status).toBe(204);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(response.headers.get("Access-Control-Allow-Methods")).toBe("GET, OPTIONS");
    expect(response.headers.get("Access-Control-Allow-Headers")).toBe("X-API-Key");
  });
});

describe("API key authentication", () => {
  it("returns 401 when X-API-Key is missing or blank and never touches the repository", async () => {
    for (const key of [null, "", "   "]) {
      const repo = fakeRepository();
      const { deps } = makeDeps(repo);
      const response = await handleListServers(getRequest("/api/v1/servers", key), deps);
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({
        error: "Требуется API-ключ в заголовке X-API-Key.",
      });
      expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
      expect(repo.findActiveKeyByHash).not.toHaveBeenCalled();
      expect(repo.listServers).not.toHaveBeenCalled();
    }
  });

  it("hashes the header value before lookup and rejects unknown or revoked keys", async () => {
    const repo = fakeRepository({ findActiveKeyByHash: vi.fn(async () => null) });
    const { deps } = makeDeps(repo);
    const response = await handleListServers(getRequest("/api/v1/servers", `  ${KEY}  `), deps);
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Недействительный API-ключ." });
    expect(repo.findActiveKeyByHash).toHaveBeenCalledWith(hashApiKey(KEY));
    expect(repo.findActiveKeyByHash).not.toHaveBeenCalledWith(KEY);
    expect(repo.incrementUsage).not.toHaveBeenCalled();
  });

  it("returns 500 when key lookup fails", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const repo = fakeRepository({
      findActiveKeyByHash: vi.fn(async () => {
        throw new Error("db down");
      }),
    });
    const { deps } = makeDeps(repo);
    const response = await handleListServers(getRequest("/api/v1/servers"), deps);
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Не удалось обработать запрос. Попробуйте позже.",
    });
    expect(consoleError).toHaveBeenCalled();
  });
});

describe("rate limiting", () => {
  it("allows 300 authenticated requests per hour per key and returns 429 with Retry-After", async () => {
    expect(API_RATE_LIMIT).toEqual({ limit: 300, windowMs: 60 * 60 * 1000 });
    const limiter = createMemoryRateLimiter({ limit: 1, windowMs: 60_000 });
    const repo = fakeRepository();
    const { deps } = makeDeps(repo, { rateLimiter: limiter });

    const first = await handleListServers(getRequest("/api/v1/servers"), deps);
    expect(first.status).toBe(200);
    const second = await handleListServers(getRequest("/api/v1/servers"), deps);
    expect(second.status).toBe(429);
    expect(second.headers.get("Retry-After")).toBe("60");
    expect(second.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(await second.json()).toEqual({
      error: "Превышен лимит запросов. Попробуйте позже.",
      code: "rate_limited",
    });
    expect(repo.findActiveKeyByHash).toHaveBeenCalledTimes(2);
    expect(repo.listServers).toHaveBeenCalledTimes(1);
    expect(repo.incrementUsage).toHaveBeenCalledTimes(1);
  });

  it("tracks limits separately for different key ids", async () => {
    const limiter = createMemoryRateLimiter({ limit: 1, windowMs: 60_000 });
    const check = vi.spyOn(limiter, "check");
    const repo = fakeRepository({
      findActiveKeyByHash: vi.fn(async (hash: string) =>
        hash === hashApiKey("first") ? { id: "key-1" } : { id: "key-2" },
      ),
    });
    const { deps } = makeDeps(repo, { rateLimiter: limiter });

    expect((await handleListServers(getRequest("/api/v1/servers", "first"), deps)).status).toBe(200);
    expect((await handleListServers(getRequest("/api/v1/servers", "first"), deps)).status).toBe(429);
    expect((await handleListServers(getRequest("/api/v1/servers", "second"), deps)).status).toBe(200);
    expect(check).toHaveBeenNthCalledWith(1, "api-key:key-1", NOW);
    expect(check).toHaveBeenNthCalledWith(2, "api-key:key-1", NOW);
    expect(check).toHaveBeenNthCalledWith(3, "api-key:key-2", NOW);
  });
});

describe("handleListServers", () => {
  it("uses default pagination, increments UTC daily usage and adds CORS/no-store headers", async () => {
    const repo = fakeRepository();
    const { deps } = makeDeps(repo);
    const response = await handleListServers(getRequest("/api/v1/servers"), deps);
    expect(response.status).toBe(200);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual(LIST_RESULT);
    expect(repo.listServers).toHaveBeenCalledWith({ limit: 50, offset: 0, now: NOW });
    expect(repo.incrementUsage).toHaveBeenCalledWith("key-1", "2026-12-28");
  });

  it("passes explicit limit and offset after authenticating", async () => {
    const repo = fakeRepository();
    const { deps } = makeDeps(repo);
    const response = await handleListServers(
      getRequest("/api/v1/servers?limit=2&offset=3"),
      deps,
    );
    expect(response.status).toBe(200);
    expect(repo.listServers).toHaveBeenCalledWith({ limit: 2, offset: 3, now: NOW });
    expect(repo.incrementUsage).toHaveBeenCalledWith("key-1", "2026-12-28");
  });

  it("returns 400 for invalid pagination without querying servers or incrementing usage", async () => {
    const repo = fakeRepository();
    const { deps } = makeDeps(repo);
    const response = await handleListServers(
      getRequest("/api/v1/servers?limit=0&offset=-1"),
      deps,
    );
    expect(response.status).toBe(400);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(await response.json()).toEqual({
      error: "Некорректные параметры запроса",
      errors: {
        limit: "Параметр limit должен быть целым числом от 1 до 100.",
        offset: "Параметр offset должен быть целым числом не меньше 0.",
      },
    });
    expect(repo.listServers).not.toHaveBeenCalled();
    expect(repo.incrementUsage).not.toHaveBeenCalled();
  });

  it("returns 500 when listing fails or usage cannot be recorded", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const listRepo = fakeRepository({
      listServers: vi.fn(async () => {
        throw new Error("db down");
      }),
    });
    const listResponse = await handleListServers(
      getRequest("/api/v1/servers"),
      makeDeps(listRepo).deps,
    );
    expect(listResponse.status).toBe(500);
    expect(await listResponse.json()).toEqual({
      error: "Не удалось обработать запрос. Попробуйте позже.",
    });
    expect(listRepo.incrementUsage).not.toHaveBeenCalled();

    const usageRepo = fakeRepository({
      incrementUsage: vi.fn(async () => {
        throw new Error("usage down");
      }),
    });
    const usageResponse = await handleListServers(
      getRequest("/api/v1/servers"),
      makeDeps(usageRepo).deps,
    );
    expect(usageResponse.status).toBe(500);
    expect(await usageResponse.json()).toEqual({
      error: "Не удалось обработать запрос. Попробуйте позже.",
    });
  });
});

describe("handleGetServer", () => {
  it("returns server details, last check and day/week/month stats and increments usage", async () => {
    const repo = fakeRepository();
    const { deps } = makeDeps(repo);
    const response = await handleGetServer("server-one", getRequest("/api/v1/servers/server-one"), deps);
    expect(response.status).toBe(200);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(await response.json()).toEqual(DETAIL_RESULT);
    expect(repo.getServerBySlug).toHaveBeenCalledWith("server-one", NOW);
    expect(repo.incrementUsage).toHaveBeenCalledWith("key-1", "2026-12-28");
  });

  it("returns 404 for an unknown or pending slug without incrementing usage", async () => {
    const repo = fakeRepository({ getServerBySlug: vi.fn(async () => null) });
    const { deps } = makeDeps(repo);
    const response = await handleGetServer("missing", getRequest("/api/v1/servers/missing"), deps);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Сервер не найден." });
    expect(repo.incrementUsage).not.toHaveBeenCalled();
  });

  it("returns 500 when detail lookup fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const repo = fakeRepository({
      getServerBySlug: vi.fn(async () => {
        throw new Error("db down");
      }),
    });
    const { deps } = makeDeps(repo);
    const response = await handleGetServer("server-one", getRequest("/api/v1/servers/server-one"), deps);
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Не удалось обработать запрос. Попробуйте позже.",
    });
    expect(repo.incrementUsage).not.toHaveBeenCalled();
  });
});
