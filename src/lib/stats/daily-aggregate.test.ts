import { describe, expect, it } from "vitest";
import {
  aggregateDailyStats,
  type DailyStatsSample,
} from "@/lib/stats/aggregate";

const NOW = new Date("2026-12-28T12:34:56.000Z");

function row(overrides: Partial<DailyStatsSample> = {}): DailyStatsSample {
  return {
    day: "2026-12-28",
    checksTotal: 2,
    checksOnline: 2,
    avgPlayers: 10,
    peakPlayers: 12,
    ...overrides,
  };
}

function findBucket(
  result: ReturnType<typeof aggregateDailyStats>,
  bucketStart: string,
) {
  const bucket = result.buckets.find((b) => b.bucketStart === bucketStart);
  if (!bucket) throw new Error(`bucket not found: ${bucketStart}`);
  return bucket;
}

describe("aggregateDailyStats week and month", () => {
  it("creates 7 daily UTC buckets for week and maps stored numeric values", () => {
    const result = aggregateDailyStats(
      [row({ day: "2026-12-27", checksTotal: "2", checksOnline: "1", avgPlayers: "4.0", peakPlayers: "4" })],
      "week",
      NOW,
    );
    expect(result.period).toBe("week");
    expect(result.buckets).toHaveLength(7);
    expect(result.buckets[0].bucketStart).toBe("2026-12-22T00:00:00.000Z");
    expect(result.buckets[6].bucketStart).toBe("2026-12-28T00:00:00.000Z");

    const day27 = findBucket(result, "2026-12-27T00:00:00.000Z");
    expect(day27.checksTotal).toBe(2);
    expect(day27.checksOnline).toBe(1);
    expect(day27.uptime).toBe(50);
    expect(day27.avgPlayers).toBe(4);
    expect(day27.peakPlayers).toBe(4);

    const day22 = findBucket(result, "2026-12-22T00:00:00.000Z");
    expect(day22).toEqual({
      bucketStart: "2026-12-22T00:00:00.000Z",
      uptime: null,
      avgPlayers: null,
      peakPlayers: null,
      checksTotal: 0,
      checksOnline: 0,
    });
  });

  it("creates 30 daily UTC buckets for month", () => {
    const result = aggregateDailyStats([], "month", NOW);
    expect(result.buckets).toHaveLength(30);
    expect(result.buckets[0].bucketStart).toBe("2026-11-29T00:00:00.000Z");
    expect(result.buckets[29].bucketStart).toBe("2026-12-28T00:00:00.000Z");
  });

  it("computes period summary with weighted average and peak", () => {
    const result = aggregateDailyStats(
      [
        row({ day: "2026-12-26", checksTotal: 4, checksOnline: 2, avgPlayers: 10, peakPlayers: 12 }),
        row({ day: "2026-12-28", checksTotal: 2, checksOnline: 2, avgPlayers: 20, peakPlayers: 25 }),
      ],
      "week",
      NOW,
    );
    expect(result.summary).toEqual({
      uptime: 66.7,
      avgPlayers: 15,
      peakPlayers: 25,
      checksTotal: 6,
      checksOnline: 4,
    });
  });

  it("rounds weighted average to 1 decimal", () => {
    const result = aggregateDailyStats(
      [
        row({ day: "2026-12-27", checksTotal: 2, checksOnline: 2, avgPlayers: 1.3, peakPlayers: 3 }),
        row({ day: "2026-12-28", checksTotal: 1, checksOnline: 1, avgPlayers: 2.1, peakPlayers: 4 }),
      ],
      "week",
      NOW,
    );
    expect(result.summary.avgPlayers).toBe(1.6);
  });

  it("handles all-offline days with uptime 0 and players 0", () => {
    const result = aggregateDailyStats(
      [
        row({
          day: "2026-12-28",
          checksTotal: 4,
          checksOnline: 0,
          avgPlayers: 5,
          peakPlayers: 9,
        }),
      ],
      "week",
      NOW,
    );
    const today = findBucket(result, "2026-12-28T00:00:00.000Z");
    expect(today.uptime).toBe(0);
    expect(today.avgPlayers).toBe(0);
    expect(today.peakPlayers).toBe(0);
    expect(result.summary).toEqual({
      uptime: 0,
      avgPlayers: 0,
      peakPlayers: 0,
      checksTotal: 4,
      checksOnline: 0,
    });
  });

  it("ignores invalid, out-of-window and zero-check rows", () => {
    const result = aggregateDailyStats(
      [
        row({ day: "not-a-date" }),
        row({ day: "2026-02-31" }),
        row({ day: "2026-12-21", checksTotal: 100 }),
        row({ day: "2026-12-28", checksTotal: 0, checksOnline: 0, avgPlayers: 0, peakPlayers: 0 }),
      ],
      "week",
      NOW,
    );
    expect(result.summary).toEqual({
      uptime: null,
      avgPlayers: null,
      peakPlayers: null,
      checksTotal: 0,
      checksOnline: 0,
    });
    expect(result.buckets.every((b) => b.checksTotal === 0 && b.uptime === null)).toBe(true);
  });

  it("clamps invalid negative counts and extra online checks", () => {
    const result = aggregateDailyStats(
      [
        row({ day: "2026-12-27", checksTotal: -3, checksOnline: 1 }),
        row({ day: "2026-12-28", checksTotal: 2, checksOnline: 5, avgPlayers: 10, peakPlayers: 8 }),
      ],
      "week",
      NOW,
    );
    expect(findBucket(result, "2026-12-27T00:00:00.000Z").checksTotal).toBe(0);
    const today = findBucket(result, "2026-12-28T00:00:00.000Z");
    expect(today.checksTotal).toBe(2);
    expect(today.checksOnline).toBe(2);
    expect(today.uptime).toBe(100);
    expect(today.avgPlayers).toBe(10);
    expect(today.peakPlayers).toBe(8);
    expect(result.summary.uptime).toBe(100);
  });

  it("returns empty null summary when there are no rows", () => {
    const result = aggregateDailyStats([], "week", NOW);
    expect(result.summary).toEqual({
      uptime: null,
      avgPlayers: null,
      peakPlayers: null,
      checksTotal: 0,
      checksOnline: 0,
    });
  });
});
