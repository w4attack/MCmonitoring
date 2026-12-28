import { describe, expect, it } from "vitest";
import {
  API_DOCS_MONETIZATION_NOTE,
  buildApiDocs,
  resolveDocsSiteUrl,
} from "./content";

describe("API docs content", () => {
  const docs = buildApiDocs("https://mcmonitoring.example/");

  it("normalizes base URLs and builds endpoint links", () => {
    expect(docs.siteUrl).toBe("https://mcmonitoring.example");
    expect(docs.apiBaseUrl).toBe("https://mcmonitoring.example/api/v1");
    expect(docs.adminKeyPath).toBe("/admin/api-keys");
    expect(docs.endpoints.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toEqual([
      "GET /api/v1/servers",
      "GET /api/v1/servers/{slug}",
    ]);
    expect(docs.endpoints[0].curl).toContain(
      "https://mcmonitoring.example/api/v1/servers?limit=10&offset=0",
    );
    expect(docs.endpoints[0].curl).toContain("X-API-Key: mcm_REPLACE_ME");
    expect(docs.endpoints[1].curl).toContain(
      "https://mcmonitoring.example/api/v1/servers/example-server",
    );
    expect(docs.quickStartCurl).toContain("X-API-Key: mcm_REPLACE_ME");
    expect(docs.jsExample).toContain("fetch(\"https://mcmonitoring.example/api/v1/servers?limit=10\"");
    expect(docs.jsExample).toContain('"X-API-Key": "mcm_REPLACE_ME"');
  });

  it("documents list endpoint fields, params, and response example", () => {
    const [list] = docs.endpoints;
    expect(list.queryParams?.map((param) => param.name)).toEqual(["limit", "offset"]);
    expect(list.responseFields?.map((field) => field.name)).toEqual([
      "id",
      "slug",
      "name",
      "ip",
      "port",
      "edition",
      "status",
      "playersOnline",
      "playersMax",
      "tags",
      "uptime24h",
      "avgPlayers24h",
    ]);

    const response = list.response as {
      servers: Array<Record<string, unknown>>;
      pagination: { limit: number; offset: number; total: number };
    };
    expect(response.servers).toHaveLength(1);
    expect(response.servers[0]).toMatchObject({
      slug: "example-server",
      name: "Example Server",
      ip: "play.example.com",
      port: 25565,
      edition: "java",
      status: "online",
      playersOnline: 42,
      playersMax: 100,
    });
    expect(response.pagination).toEqual({ limit: 50, offset: 0, total: 1 });
  });

  it("documents detail endpoint with last check and day/week/month stats", () => {
    const detail = docs.endpoints[1];
    const response = detail.response as {
      server: { slug: string; description: string; verified: boolean; featured: boolean };
      lastCheck: { online: boolean; playersOnline: number } | null;
      stats: Record<string, { period: string; buckets: unknown[]; summary: Record<string, unknown> }>;
    };
    expect(response.server).toMatchObject({
      slug: "example-server",
      description: expect.any(String),
      verified: true,
      featured: false,
    });
    expect(response.lastCheck).toMatchObject({ online: true, playersOnline: 42 });
    expect(Object.keys(response.stats)).toEqual(["day", "week", "month"]);
    expect(response.stats.day.period).toBe("day");
    expect(response.stats.week.period).toBe("week");
    expect(response.stats.month.period).toBe("month");
    expect(response.stats.day.buckets.length).toBeGreaterThan(0);
    expect(response.stats.day.summary).toHaveProperty("uptime");
    expect(response.stats.day.summary).toHaveProperty("avgPlayers");
    expect(response.stats.day.summary).toHaveProperty("peakPlayers");
    expect(detail.notes?.join(" ")).toContain("только одобренные");
  });

  it("documents authentication, key creation, and limits", () => {
    expect(docs.authHeader).toBe("X-API-Key");
    expect(docs.keyPlaceholder).toBe("mcm_REPLACE_ME");
    expect(docs.authNotes.join(" ")).toContain("X-API-Key");
    expect(docs.authNotes.join(" ")).toContain("SHA-256");
    expect(docs.keySteps.join(" ")).toContain("API-ключи");
    expect(docs.rateLimit.requestsPerHour).toBe(300);
    expect(docs.rateLimit.retryAfterHeader).toBe("Retry-After");
    expect(docs.rateLimit.note).toContain("200");
    expect(docs.pagination).toEqual({
      defaultLimit: 50,
      minLimit: 1,
      maxLimit: 100,
      defaultOffset: 0,
    });
    expect(docs.cors).toMatchObject({
      origin: "*",
      methods: "GET, OPTIONS",
      allowHeaders: "X-API-Key",
      preflight: "204 No Content",
      cacheControl: "no-store",
    });
    expect(docs.cors.note).toContain("cookie");
  });

  it("lists API errors with examples and rate limit details", () => {
    expect(docs.errors.map((error) => error.status)).toEqual([400, 401, 401, 404, 429, 500]);
    expect(docs.errors[0].example).toMatchObject({
      error: "Некорректные параметры запроса",
      errors: {
        limit: "Параметр limit должен быть целым числом от 1 до 100.",
      },
    });
    expect(docs.errors[1].example).toEqual({
      error: "Требуется API-ключ в заголовке X-API-Key.",
    });
    expect(docs.errors[2].example).toEqual({
      error: "Недействительный API-ключ.",
    });
    expect(docs.errors[3].example).toEqual({
      error: "Сервер не найден.",
    });
    expect(docs.errors[4].example).toEqual({
      error: "Превышен лимит запросов. Попробуйте позже.",
      code: "rate_limited",
    });
    expect(docs.errors[4].headers).toContain("Retry-After");
    expect(docs.errors[5].example).toEqual({
      error: "Не удалось обработать запрос. Попробуйте позже.",
    });
  });

  it("includes the required monetization note", () => {
    expect(docs.monetizationNote).toBe(API_DOCS_MONETIZATION_NOTE);
    expect(docs.monetizationNote).toContain("Цены и выплаты пока недоступны");
    expect(docs.monetizationNote.toLocaleLowerCase("ru")).toContain("бесплат");
    expect(docs.monetizationNote.toLocaleLowerCase("ru")).toContain("будущ");
  });

  it("resolves the docs origin from request headers safely", () => {
    expect(
      resolveDocsSiteUrl({ host: "localhost:3017", proto: null, fallback: "http://localhost:3000" }),
    ).toBe("http://localhost:3017");
    expect(
      resolveDocsSiteUrl({
        host: "mcmonitoring.example",
        proto: null,
        fallback: "http://localhost:3000",
      }),
    ).toBe("https://mcmonitoring.example");
    expect(
      resolveDocsSiteUrl({
        host: "mcmonitoring.example:8443",
        proto: "https, http",
        fallback: "http://localhost:3000",
      }),
    ).toBe("https://mcmonitoring.example:8443");
    expect(
      resolveDocsSiteUrl({
        host: "mcmonitoring.example",
        proto: "http",
        fallback: "https://fallback.example",
      }),
    ).toBe("http://mcmonitoring.example");
    expect(
      resolveDocsSiteUrl({
        host: "evil.example/path",
        proto: "http",
        fallback: "https://fallback.example/",
      }),
    ).toBe("https://fallback.example");
    expect(
      resolveDocsSiteUrl({ host: null, proto: "https", fallback: "https://fallback.example/" }),
    ).toBe("https://fallback.example");
  });
});
