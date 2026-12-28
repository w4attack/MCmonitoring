import { describe, expect, it } from "vitest";
import {
  DEFAULT_DISPLAY_METRICS,
  DISPLAY_METRIC_OPTIONS,
  getVisibleChartMetrics,
  parseDisplayMetrics,
} from "@/lib/settings";

describe("parseDisplayMetrics", () => {
  it("defaults all flags to true for missing or malformed values", () => {
    expect(parseDisplayMetrics(undefined)).toEqual(DEFAULT_DISPLAY_METRICS);
    expect(parseDisplayMetrics(null)).toEqual(DEFAULT_DISPLAY_METRICS);
    expect(parseDisplayMetrics("all")).toEqual(DEFAULT_DISPLAY_METRICS);
    expect(parseDisplayMetrics([false, false])).toEqual(DEFAULT_DISPLAY_METRICS);
  });

  it("keeps boolean values and ignores wrong types", () => {
    expect(
      parseDisplayMetrics({
        uptime: false,
        avgPlayers: "no",
        peakPlayers: false,
        playersCount: 0,
        lastCheck: false,
        unknown: false,
      }),
    ).toEqual({
      uptime: false,
      avgPlayers: true,
      peakPlayers: false,
      playersCount: true,
      lastCheck: false,
    });
  });

  it("accepts a full valid object", () => {
    const flags = {
      uptime: false,
      avgPlayers: false,
      peakPlayers: false,
      playersCount: false,
      lastCheck: false,
    };
    expect(parseDisplayMetrics(flags)).toEqual(flags);
  });
});

describe("DISPLAY_METRIC_OPTIONS", () => {
  it("exposes every display toggle in a stable order with Russian labels", () => {
    expect(DISPLAY_METRIC_OPTIONS.map((option) => option.key)).toEqual([
      "uptime",
      "avgPlayers",
      "peakPlayers",
      "playersCount",
      "lastCheck",
    ]);
    expect(DISPLAY_METRIC_OPTIONS.map((option) => option.label)).toEqual([
      "Аптайм",
      "Средний онлайн",
      "Пик онлайна",
      "Игроки онлайн",
      "Последняя проверка",
    ]);
  });
});

describe("getVisibleChartMetrics", () => {
  it("returns all chart flags when enabled", () => {
    expect(getVisibleChartMetrics(DEFAULT_DISPLAY_METRICS)).toEqual({
      uptime: true,
      avgPlayers: true,
      peakPlayers: true,
      any: true,
    });
  });

  it("reports no visible charts when all chart flags are off", () => {
    expect(
      getVisibleChartMetrics({
        uptime: false,
        avgPlayers: false,
        peakPlayers: false,
        playersCount: true,
        lastCheck: true,
      }),
    ).toEqual({ uptime: false, avgPlayers: false, peakPlayers: false, any: false });
  });
});
