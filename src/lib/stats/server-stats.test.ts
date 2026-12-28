import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildChartPoints,
  formatAvgPlayers,
  formatPeakPlayers,
  formatUptime,
  isStatsPayload,
  parseStatsPeriod,
} from "@/lib/stats/server-stats";
import {
  handleServerStats,
  type ServerStatsHandlerDeps,
} from "@/lib/stats/server-stats-api";
import type { AggregatedPeriod } from "@/lib/stats/aggregate";

const NOW = new Date("2026-12-28T12:34:56.000Z");

function statsPayload(period: AggregatedPeriod["period"] = "day"): AggregatedPeriod {
  return {
    period,
    buckets: [
      {
        bucketStart: "2026-12-28T12:00:00.000Z",
        uptime: 100,
        avgPlayers: 5,
        peakPlayers: 8,
        checksTotal: 2,
        checksOnline: 2,
      },
    ],
    summary: {
      uptime: 100,
      avgPlayers: 5,
      peakPlayers: 8,
      checksTotal: 2,
      checksOnline: 2,
    },
  };
}

function statsRequest(period?: string): Request {
  const query = period === undefined ? "" : `?period=${encodeURIComponent(period)}`;
  return new Request(`http://localhost/api/servers/alpha/stats${query}`);
}

function deps(overrides: Partial<ServerStatsHandlerDeps> = {}): ServerStatsHandlerDeps {
  return {
    loadStats: vi.fn().mockResolvedValue(statsPayload()),
    now: () => NOW,
    ...overrides,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("parseStatsPeriod", () => {
  it("defaults missing or blank values to day", () => {
    expect(parseStatsPeriod(null)).toEqual({ ok: true, period: "day" });
    expect(parseStatsPeriod(undefined)).toEqual({ ok: true, period: "day" });
    expect(parseStatsPeriod("")).toEqual({ ok: true, period: "day" });
    expect(parseStatsPeriod("   ")).toEqual({ ok: true, period: "day" });
  });

  it("accepts day, week and month with surrounding spaces", () => {
    expect(parseStatsPeriod("day")).toEqual({ ok: true, period: "day" });
    expect(parseStatsPeriod("week")).toEqual({ ok: true, period: "week" });
    expect(parseStatsPeriod(" month ")).toEqual({ ok: true, period: "month" });
  });

  it("rejects unknown periods", () => {
    expect(parseStatsPeriod("year")).toEqual({ ok: false });
    expect(parseStatsPeriod("DAY")).toEqual({ ok: false });
  });
});

describe("isStatsPayload", () => {
  it("accepts an aggregated period payload", () => {
    expect(isStatsPayload(statsPayload())).toBe(true);
    expect(isStatsPayload(statsPayload("month"))).toBe(true);
  });

  it("rejects missing or malformed payloads", () => {
    expect(isStatsPayload(null)).toBe(false);
    expect(isStatsPayload("text")).toBe(false);
    expect(isStatsPayload({})).toBe(false);
    expect(isStatsPayload({ period: "year", buckets: [], summary: {} })).toBe(false);
    expect(isStatsPayload({ period: "day", buckets: {}, summary: {} })).toBe(false);
    expect(isStatsPayload({ period: "day", buckets: [] })).toBe(false);
  });
});

describe("buildChartPoints", () => {
  it("formats hourly UTC labels for day", () => {
    const points = buildChartPoints(
      [
        {
          bucketStart: "2026-12-27T13:00:00.000Z",
          uptime: 50,
          avgPlayers: null,
          peakPlayers: null,
          checksTotal: 2,
          checksOnline: 1,
        },
      ],
      "day",
    );
    expect(points).toEqual([
      {
        label: "13:00",
        fullLabel: "27.12.2026 13:00 UTC",
        uptime: 50,
        avgPlayers: null,
        peakPlayers: null,
      },
    ]);
  });

  it("formats daily labels for week and month", () => {
    const buckets = [
      {
        bucketStart: "2026-12-22T00:00:00.000Z",
        uptime: 99.5,
        avgPlayers: 12.3,
        peakPlayers: 20,
        checksTotal: 10,
        checksOnline: 9,
      },
    ];
    for (const period of ["week", "month"] as const) {
      expect(buildChartPoints(buckets, period)).toEqual([
        {
          label: "22.12",
          fullLabel: "22.12.2026",
          uptime: 99.5,
          avgPlayers: 12.3,
          peakPlayers: 20,
        },
      ]);
    }
  });
});

describe("metric formatters", () => {
  it("formats values with 1 decimal and null as нет данных", () => {
    expect(formatUptime(99.5)).toBe("99.5%");
    expect(formatUptime(0)).toBe("0.0%");
    expect(formatUptime(null)).toBe("нет данных");
    expect(formatAvgPlayers(12.3)).toBe("12.3");
    expect(formatAvgPlayers(0)).toBe("0.0");
    expect(formatAvgPlayers(null)).toBe("нет данных");
    expect(formatPeakPlayers(20)).toBe("20");
    expect(formatPeakPlayers(0)).toBe("0");
    expect(formatPeakPlayers(null)).toBe("нет данных");
  });
});

describe("handleServerStats", () => {
  it("returns day stats as JSON by default", async () => {
    const handlerDeps = deps();
    const response = await handleServerStats("alpha", statsRequest(), handlerDeps);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await response.json()).toEqual(statsPayload());
    expect(handlerDeps.loadStats).toHaveBeenCalledWith("alpha", "day", NOW);
  });

  it("passes the requested period and returns it", async () => {
    const week = statsPayload("week");
    const handlerDeps = deps({ loadStats: vi.fn().mockResolvedValue(week) });
    const response = await handleServerStats("alpha", statsRequest("week"), handlerDeps);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(week);
    expect(handlerDeps.loadStats).toHaveBeenCalledWith("alpha", "week", NOW);
  });

  it("returns 400 for an invalid period without querying stats", async () => {
    const handlerDeps = deps();
    const response = await handleServerStats("alpha", statsRequest("year"), handlerDeps);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Некорректный период" });
    expect(handlerDeps.loadStats).not.toHaveBeenCalled();
  });

  it("returns 404 for an unknown or non-approved server", async () => {
    const response = await handleServerStats(
      "missing",
      statsRequest(),
      deps({ loadStats: vi.fn().mockResolvedValue(null) }),
    );
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Сервер не найден" });
  });

  it("returns 500 when loading stats fails", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await handleServerStats(
      "alpha",
      statsRequest(),
      deps({ loadStats: vi.fn().mockRejectedValue(new Error("db down")) }),
    );
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Не удалось загрузить статистику" });
    expect(errorSpy).toHaveBeenCalled();
  });
});
