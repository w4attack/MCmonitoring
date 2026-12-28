import { describe, expect, it } from "vitest";
import {
  applyCatalogQuery,
  buildCatalogCards,
  buildCatalogHref,
  getCatalogEmptyView,
  parseCatalogSearchParams,
  type CatalogServerCardData,
  type CatalogServerRecord,
} from "@/lib/catalog";

function card(overrides: Partial<CatalogServerCardData> = {}): CatalogServerCardData {
  return {
    id: overrides.id ?? "id-1",
    slug: overrides.slug ?? "server-1",
    name: overrides.name ?? "Сервер 1",
    ip: "play.example.com",
    port: 25565,
    edition: "java",
    description: "Описание сервера для проверки каталога",
    tags: ["Выживание"],
    verified: false,
    featured: false,
    createdAt: "2026-12-20T10:00:00.000Z",
    status: "online",
    playersOnline: 10,
    playersMax: 100,
    lastCheckAt: "2026-12-28T11:55:00.000Z",
    uptime24h: 99.5,
    avgPlayers24h: 12.3,
    ...overrides,
  };
}

function record(overrides: Partial<CatalogServerRecord> = {}): CatalogServerRecord {
  return {
    id: overrides.id ?? "s1",
    slug: overrides.slug ?? "server-1",
    name: overrides.name ?? "Сервер 1",
    ip: "play.example.com",
    port: 25565,
    edition: "java",
    description: "Описание сервера для проверки каталога",
    tags: ["Выживание"],
    approvalStatus: "approved",
    verified: false,
    featured: false,
    createdAt: "2026-12-20T10:00:00.000Z",
    ...overrides,
  };
}

describe("parseCatalogSearchParams", () => {
  it("returns defaults for empty input", () => {
    expect(parseCatalogSearchParams({})).toEqual({
      q: "",
      edition: undefined,
      tag: undefined,
      onlineOnly: false,
      sort: "newest",
      page: 1,
    });
  });

  it("trims search and ignores invalid filter/sort/page values", () => {
    const parsed = parseCatalogSearchParams({
      q: "  Мой сервер  ",
      edition: "xbox",
      tag: "Неизвестный",
      online: "0",
      sort: "random",
      page: "-5",
    });
    expect(parsed).toEqual({
      q: "Мой сервер",
      edition: undefined,
      tag: undefined,
      onlineOnly: false,
      sort: "newest",
      page: 1,
    });
  });

  it("parses valid filters, first array value and page", () => {
    const parsed = parseCatalogSearchParams({
      q: ["PvP", "ignored"],
      edition: "bedrock",
      tag: "PvP",
      online: "1",
      sort: "players",
      page: "3",
    });
    expect(parsed).toEqual({
      q: "PvP",
      edition: "bedrock",
      tag: "PvP",
      onlineOnly: true,
      sort: "players",
      page: 3,
    });
  });

  it("treats whitespace-only search as empty", () => {
    expect(parseCatalogSearchParams({ q: "   " }).q).toBe("");
  });
});

describe("applyCatalogQuery", () => {
  const servers = [
    card({
      id: "1",
      name: "Альфа Выживание",
      edition: "java",
      tags: ["Выживание", "PvP"],
      status: "online",
      playersOnline: 5,
      uptime24h: 80,
      createdAt: "2026-12-24T10:00:00.000Z",
      featured: false,
    }),
    card({
      id: "2",
      name: "Бета Мини-игры",
      edition: "bedrock",
      tags: ["Мини-игры"],
      status: "offline",
      playersOnline: null,
      uptime24h: null,
      createdAt: "2026-12-25T10:00:00.000Z",
      featured: false,
    }),
    card({
      id: "3",
      name: "Гамма PvP",
      edition: "java",
      tags: ["Выживание", "PvP"],
      status: "online",
      playersOnline: 20,
      uptime24h: 100,
      createdAt: "2026-12-23T10:00:00.000Z",
      featured: true,
    }),
    card({
      id: "4",
      name: "Дельта Анархия",
      edition: "java",
      tags: ["Анархия"],
      status: "offline",
      playersOnline: null,
      uptime24h: 50,
      createdAt: "2026-12-26T10:00:00.000Z",
      featured: false,
    }),
  ];

  it("filters by search case-insensitively", () => {
    const result = applyCatalogQuery(
      servers,
      parseCatalogSearchParams({ q: "ГАММА" }),
    );
    expect(result.total).toBe(1);
    expect(result.pageItems[0].id).toBe("3");
  });

  it("combines search, edition, tag and online-only filters", () => {
    const result = applyCatalogQuery(
      servers,
      parseCatalogSearchParams({
        q: "а",
        edition: "java",
        tag: "PvP",
        online: "1",
      }),
    );
    expect(result.total).toBe(2);
    expect(result.pageItems.map((s) => s.id).sort()).toEqual(["1", "3"]);
  });

  it("filters by online only", () => {
    const result = applyCatalogQuery(
      servers,
      parseCatalogSearchParams({ online: "true" }),
    );
    expect(result.total).toBe(2);
    expect(result.pageItems.every((s) => s.status === "online")).toBe(true);
  });

  it("sorts by players online descending with nulls last", () => {
    const result = applyCatalogQuery(
      servers,
      parseCatalogSearchParams({ sort: "players" }),
    );
    expect(result.pageItems.map((s) => s.id)).toEqual(["3", "1", "4", "2"]);
  });

  it("sorts by uptime descending with nulls last", () => {
    const result = applyCatalogQuery(
      servers,
      parseCatalogSearchParams({ sort: "uptime" }),
    );
    expect(result.pageItems.map((s) => s.id)).toEqual(["3", "1", "4", "2"]);
  });

  it("default sort puts featured servers first, then newest first", () => {
    const result = applyCatalogQuery(servers, parseCatalogSearchParams({}));
    expect(result.pageItems.map((s) => s.id)).toEqual(["3", "4", "2", "1"]);
  });

  it("paginates by 24 items and returns an empty page out of range", () => {
    const many = Array.from({ length: 25 }, (_, i) =>
      card({
        id: String(i + 1),
        slug: `server-${i + 1}`,
        name: `Сервер ${i + 1}`,
        createdAt: new Date(Date.UTC(2026, 11, 1, 0, i)).toISOString(),
      }),
    );

    const first = applyCatalogQuery(many, parseCatalogSearchParams({}));
    expect(first.total).toBe(25);
    expect(first.totalPages).toBe(2);
    expect(first.pageItems).toHaveLength(24);

    const second = applyCatalogQuery(many, parseCatalogSearchParams({ page: "2" }));
    expect(second.pageItems).toHaveLength(1);
    expect(second.pageItems[0].id).toBe("1");

    const outOfRange = applyCatalogQuery(many, parseCatalogSearchParams({ page: "3" }));
    expect(outOfRange.pageItems).toEqual([]);
    expect(outOfRange.total).toBe(25);
  });

  it("returns empty results for empty input", () => {
    const result = applyCatalogQuery([], parseCatalogSearchParams({}));
    expect(result.total).toBe(0);
    expect(result.totalPages).toBe(0);
    expect(result.pageItems).toEqual([]);
  });
});

describe("getCatalogEmptyView", () => {
  it("returns null when there are items", () => {
    expect(
      getCatalogEmptyView({ total: 5, hasFilters: false, page: 1, totalPages: 1 }),
    ).toBeNull();
  });

  it("returns the friendly empty catalog state with the add-server CTA", () => {
    expect(
      getCatalogEmptyView({ total: 0, hasFilters: false, page: 1, totalPages: 0 }),
    ).toEqual({
      title: "Пока нет серверов",
      description: "Как только первые серверы пройдут модерацию, они появятся в каталоге.",
      actionLabel: "Добавить сервер",
      actionKind: "add",
    });
  });

  it("distinguishes an empty catalog from empty filtered results and out-of-range page", () => {
    expect(
      getCatalogEmptyView({ total: 0, hasFilters: false, page: 1, totalPages: 0 }),
    ).toMatchObject({ actionKind: "add", title: "Пока нет серверов" });

    expect(
      getCatalogEmptyView({ total: 0, hasFilters: true, page: 1, totalPages: 0 }),
    ).toMatchObject({ actionKind: "reset", title: "Серверы не найдены" });

    expect(
      getCatalogEmptyView({ total: 30, hasFilters: false, page: 5, totalPages: 2 }),
    ).toMatchObject({ actionKind: "first-page", title: "Страница не найдена" });

    expect(
      getCatalogEmptyView({ total: 30, hasFilters: true, page: 5, totalPages: 2 }),
    ).toMatchObject({ actionKind: "first-page" });
  });
});

describe("buildCatalogHref", () => {
  it("builds clean root url for defaults", () => {
    expect(buildCatalogHref(parseCatalogSearchParams({}))).toBe("/");
  });

  it("keeps active filters and sort in links", () => {
    const href = buildCatalogHref(
      parseCatalogSearchParams({
        q: "PvP сервер",
        edition: "java",
        tag: "PvP",
        online: "1",
        sort: "players",
        page: "2",
      }),
    );
    expect(href).toBe(
      "/?q=PvP+%D1%81%D0%B5%D1%80%D0%B2%D0%B5%D1%80&edition=java&tag=PvP&online=1&sort=players&page=2",
    );
  });

  it("omits page=1 and default sort", () => {
    expect(
      buildCatalogHref(parseCatalogSearchParams({ edition: "bedrock", page: "1" })),
    ).toBe("/?edition=bedrock");
  });
});

describe("buildCatalogCards", () => {
  const now = new Date("2026-12-28T12:00:00.000Z");

  it("excludes pending and rejected servers", () => {
    const cards = buildCatalogCards(
      [
        record({ id: "ok", approvalStatus: "approved" }),
        record({ id: "wait", approvalStatus: "pending" }),
        record({ id: "no", approvalStatus: "rejected" }),
      ],
      {},
      now,
    );
    expect(cards.map((c) => c.id)).toEqual(["ok"]);
  });

  it("maps latest check to online status, players and 24h stats", () => {
    const cards = buildCatalogCards(
      [record({ id: "s1" })],
      {
        s1: [
          {
            checkedAt: "2026-12-28T11:00:00.000Z",
            online: true,
            playersOnline: 10,
            playersMax: 100,
          },
          {
            checkedAt: "2026-12-28T11:55:00.000Z",
            online: true,
            playersOnline: 20,
            playersMax: 100,
          },
          {
            checkedAt: "2026-12-27T10:00:00.000Z",
            online: true,
            playersOnline: 999,
            playersMax: 1000,
          },
        ],
      },
      now,
    );
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({
      id: "s1",
      status: "online",
      playersOnline: 20,
      playersMax: 100,
      lastCheckAt: "2026-12-28T11:55:00.000Z",
      uptime24h: 100,
      avgPlayers24h: 15,
    });
  });

  it("marks offline latest check and hides players, but keeps uptime stats", () => {
    const cards = buildCatalogCards(
      [record({ id: "s1" })],
      {
        s1: [
          {
            checkedAt: "2026-12-28T11:00:00.000Z",
            online: true,
            playersOnline: 10,
            playersMax: 100,
          },
          {
            checkedAt: "2026-12-28T11:55:00.000Z",
            online: false,
            playersOnline: null,
            playersMax: null,
          },
        ],
      },
      now,
    );
    expect(cards[0]).toMatchObject({
      status: "offline",
      playersOnline: null,
      playersMax: null,
      lastCheckAt: "2026-12-28T11:55:00.000Z",
      uptime24h: 50,
      avgPlayers24h: 10,
    });
  });

  it("returns unknown status and null stats when no checks exist", () => {
    const cards = buildCatalogCards([record({ id: "s1" })], {}, now);
    expect(cards[0]).toMatchObject({
      status: "unknown",
      playersOnline: null,
      playersMax: null,
      lastCheckAt: null,
      uptime24h: null,
      avgPlayers24h: null,
    });
  });
});
