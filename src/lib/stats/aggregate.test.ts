import { describe, expect, it } from "vitest";
import {
  aggregateBuckets,
  buildDailyStats,
  type CheckSample,
} from "@/lib/stats/aggregate";

const NOW = new Date("2026-12-28T12:34:56.000Z");

function sample(
  checkedAt: string,
  online: boolean,
  playersOnline: number | null = online ? 10 : null,
): CheckSample {
  return { checkedAt, online, playersOnline };
}

function findBucket(result: ReturnType<typeof aggregateBuckets>, bucketStart: string) {
  const bucket = result.buckets.find((b) => b.bucketStart === bucketStart);
  if (!bucket) throw new Error(`bucket not found: ${bucketStart}`);
  return bucket;
}

describe("aggregateBuckets day period", () => {
  it("creates 24 hourly UTC buckets for the last 24 hours", () => {
    const result = aggregateBuckets([], "day", NOW);
    expect(result.buckets).toHaveLength(24);
    expect(result.buckets[0].bucketStart).toBe("2026-12-27T13:00:00.000Z");
    expect(result.buckets[23].bucketStart).toBe("2026-12-28T12:00:00.000Z");
  });

  it("buckets checks by hour, ignores out-of-window samples and keeps empty buckets null", () => {
    const samples: CheckSample[] = [
      sample("2026-12-27T12:30:00.000Z", true, 50),
      sample("2026-12-28T11:10:00.000Z", true, 10),
      sample("2026-12-28T11:55:00.000Z", false, null),
      sample("2026-12-28T12:05:00.000Z", true, 15),
      sample("2026-12-28T12:20:00.000Z", true, 20),
      sample("2026-12-28T13:01:00.000Z", true, 99),
    ];
    const result = aggregateBuckets(samples, "day", NOW);

    const first = result.buckets[0];
    expect(first.checksTotal).toBe(0);
    expect(first.uptime).toBeNull();
    expect(first.avgPlayers).toBeNull();
    expect(first.peakPlayers).toBeNull();

    const eleven = findBucket(result, "2026-12-28T11:00:00.000Z");
    expect(eleven.checksTotal).toBe(2);
    expect(eleven.checksOnline).toBe(1);
    expect(eleven.uptime).toBe(50);
    expect(eleven.avgPlayers).toBe(10);
    expect(eleven.peakPlayers).toBe(10);

    const twelve = findBucket(result, "2026-12-28T12:00:00.000Z");
    expect(twelve.checksTotal).toBe(2);
    expect(twelve.uptime).toBe(100);
    expect(twelve.avgPlayers).toBe(17.5);
    expect(twelve.peakPlayers).toBe(20);

    expect(result.summary.checksTotal).toBe(4);
    expect(result.summary.checksOnline).toBe(3);
    expect(result.summary.uptime).toBe(75);
  });

  it("includes samples exactly on the earliest bucket boundary", () => {
    const result = aggregateBuckets(
      [sample("2026-12-27T13:00:00.000Z", true, 4)],
      "day",
      NOW,
    );
    const bucket = findBucket(result, "2026-12-27T13:00:00.000Z");
    expect(bucket.checksTotal).toBe(1);
    expect(bucket.uptime).toBe(100);
  });

  it("rounds uptime and average players to 1 decimal", () => {
    const result = aggregateBuckets(
      [
        sample("2026-12-28T12:01:00.000Z", true, 1),
        sample("2026-12-28T12:02:00.000Z", true, 1),
        sample("2026-12-28T12:03:00.000Z", true, 2),
        sample("2026-12-28T12:04:00.000Z", false, null),
      ],
      "day",
      NOW,
    );
    const bucket = findBucket(result, "2026-12-28T12:00:00.000Z");
    expect(bucket.uptime).toBe(75);
    expect(bucket.avgPlayers).toBe(1.3);
    expect(bucket.peakPlayers).toBe(2);

    const third = aggregateBuckets(
      [
        sample("2026-12-28T12:01:00.000Z", true, 1),
        sample("2026-12-28T12:02:00.000Z", true, 1),
        sample("2026-12-28T12:03:00.000Z", false, null),
      ],
      "day",
      NOW,
    );
    expect(third.summary.uptime).toBe(66.7);
  });
});

describe("aggregateBuckets week and month periods", () => {
  it("creates 7 daily UTC buckets for week", () => {
    const result = aggregateBuckets(
      [
        sample("2026-12-21T23:59:59.000Z", true, 50),
        sample("2026-12-22T00:00:00.000Z", true, 4),
        sample("2026-12-28T09:00:00.000Z", true, 8),
      ],
      "week",
      NOW,
    );
    expect(result.buckets).toHaveLength(7);
    expect(result.buckets[0].bucketStart).toBe("2026-12-22T00:00:00.000Z");
    expect(result.buckets[6].bucketStart).toBe("2026-12-28T00:00:00.000Z");

    const firstDay = result.buckets[0];
    expect(firstDay.checksTotal).toBe(1);
    expect(firstDay.avgPlayers).toBe(4);
    const lastDay = result.buckets[6];
    expect(lastDay.checksTotal).toBe(1);
    expect(lastDay.avgPlayers).toBe(8);
  });

  it("creates 30 daily UTC buckets for month", () => {
    const result = aggregateBuckets([], "month", NOW);
    expect(result.buckets).toHaveLength(30);
    expect(result.buckets[0].bucketStart).toBe("2026-11-29T00:00:00.000Z");
    expect(result.buckets[29].bucketStart).toBe("2026-12-28T00:00:00.000Z");
  });

  it("splits checks across UTC midnight on daily buckets", () => {
    const result = aggregateBuckets(
      [
        sample("2026-12-27T23:59:59.000Z", true, 10),
        sample("2026-12-28T00:01:00.000Z", true, 20),
      ],
      "week",
      NOW,
    );
    const day27 = findBucket(result, "2026-12-27T00:00:00.000Z");
    const day28 = findBucket(result, "2026-12-28T00:00:00.000Z");
    expect(day27.checksTotal).toBe(1);
    expect(day27.avgPlayers).toBe(10);
    expect(day28.checksTotal).toBe(1);
    expect(day28.avgPlayers).toBe(20);
  });
});

describe("aggregateBuckets edge cases", () => {
  it("returns null metrics and zero counts when there is no data", () => {
    const result = aggregateBuckets([], "day", NOW);
    expect(result.summary).toEqual({
      uptime: null,
      avgPlayers: null,
      peakPlayers: null,
      checksTotal: 0,
      checksOnline: 0,
    });
  });

  it("returns uptime 0 and players 0 when all checks are offline", () => {
    const result = aggregateBuckets(
      [
        sample("2026-12-28T12:01:00.000Z", false, null),
        sample("2026-12-28T12:02:00.000Z", false, null),
      ],
      "day",
      NOW,
    );
    expect(result.summary).toEqual({
      uptime: 0,
      avgPlayers: 0,
      peakPlayers: 0,
      checksTotal: 2,
      checksOnline: 0,
    });
  });

  it("handles a single online check", () => {
    const result = aggregateBuckets(
      [sample("2026-12-28T12:10:00.000Z", true, 5)],
      "day",
      NOW,
    );
    expect(result.summary.uptime).toBe(100);
    expect(result.summary.avgPlayers).toBe(5);
    expect(result.summary.peakPlayers).toBe(5);
  });

  it("computes average and peak only from online checks", () => {
    const result = aggregateBuckets(
      [
        sample("2026-12-28T12:01:00.000Z", true, 4),
        sample("2026-12-28T12:02:00.000Z", false, 100),
        sample("2026-12-28T12:03:00.000Z", true, 6),
      ],
      "day",
      NOW,
    );
    expect(result.summary.uptime).toBe(66.7);
    expect(result.summary.avgPlayers).toBe(5);
    expect(result.summary.peakPlayers).toBe(6);
  });

  it("treats null playersOnline on an online check as 0", () => {
    const result = aggregateBuckets(
      [
        sample("2026-12-28T12:01:00.000Z", true, null),
        sample("2026-12-28T12:02:00.000Z", true, 10),
      ],
      "day",
      NOW,
    );
    expect(result.summary.avgPlayers).toBe(5);
    expect(result.summary.peakPlayers).toBe(10);
  });
});

describe("buildDailyStats", () => {
  it("groups checks by UTC day and computes daily aggregates sorted by day", () => {
    const rows = buildDailyStats([
      sample("2026-12-28T00:01:00.000Z", true, 10),
      sample("2026-12-27T23:59:00.000Z", true, 4),
      sample("2026-12-27T12:00:00.000Z", false, null),
      sample("2026-12-28T00:02:00.000Z", true, 5),
      sample("2026-12-28T00:03:00.000Z", false, null),
    ]);
    expect(rows).toEqual([
      {
        day: "2026-12-27",
        checksTotal: 2,
        checksOnline: 1,
        avgPlayers: 4,
        peakPlayers: 4,
      },
      {
        day: "2026-12-28",
        checksTotal: 3,
        checksOnline: 2,
        avgPlayers: 7.5,
        peakPlayers: 10,
      },
    ]);
  });

  it("returns an empty array when there are no checks", () => {
    expect(buildDailyStats([])).toEqual([]);
  });
});
