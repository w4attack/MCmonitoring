import { describe, expect, it, vi } from "vitest";
import type { CheckResult } from "@/lib/minecraft/types";
import { offlineResult } from "@/lib/minecraft/types";
import type { DailyStatRow } from "@/lib/stats/aggregate";
import {
  bucketAt,
  runChecks,
  type CheckRow,
  type MonitoringRepository,
  type PingTarget,
  type ServerTarget,
} from "@/lib/monitoring/runner";

class MemoryRepository implements MonitoringRepository {
  servers: ServerTarget[];
  checks = new Map<string, CheckRow>();
  daily = new Map<string, DailyStatRow & { serverId: string }>();
  saveCalls = 0;
  deleteCutoffs: Date[] = [];

  constructor(servers: ServerTarget[] = []) {
    this.servers = servers;
  }

  async listApprovedServers(): Promise<ServerTarget[]> {
    return [...this.servers];
  }

  async saveChecks(rows: CheckRow[]): Promise<void> {
    this.saveCalls += 1;
    for (const row of rows) {
      this.checks.set(`${row.serverId}|${row.bucketAt}`, row);
    }
  }

  async listChecksForDay(serverId: string, day: string) {
    return [...this.checks.values()]
      .filter((row) => row.serverId === serverId && row.checkedAt.slice(0, 10) === day)
      .map((row) => ({
        checkedAt: row.checkedAt,
        online: row.online,
        playersOnline: row.playersOnline,
      }));
  }

  async upsertDailyStats(rows: Array<DailyStatRow & { serverId: string }>): Promise<void> {
    for (const row of rows) {
      this.daily.set(`${row.serverId}|${row.day}`, row);
    }
  }

  async deleteChecksBefore(cutoff: Date): Promise<number> {
    this.deleteCutoffs.push(cutoff);
    let deleted = 0;
    for (const [key, row] of this.checks) {
      if (new Date(row.checkedAt) < cutoff) {
        this.checks.delete(key);
        deleted += 1;
      }
    }
    return deleted;
  }
}

const NOW = new Date("2026-12-28T12:03:45.000Z");

function server(id: string, edition: ServerTarget["edition"] = "java"): ServerTarget {
  return { id, ip: "127.0.0.1", port: edition === "java" ? 25565 : 19132, edition };
}

function onlineResult(playersOnline: number, playersMax = 20): CheckResult {
  return {
    online: true,
    playersOnline,
    playersMax,
    latencyMs: 42,
    version: "1.21",
    motd: "Hello",
  };
}

describe("bucketAt", () => {
  it("floors a timestamp to a 5-minute UTC bucket", () => {
    expect(bucketAt(new Date("2026-12-28T12:03:45.123Z")).toISOString()).toBe(
      "2026-12-28T12:00:00.000Z",
    );
    expect(bucketAt(new Date("2026-12-28T12:05:00.000Z")).toISOString()).toBe(
      "2026-12-28T12:05:00.000Z",
    );
    expect(bucketAt(new Date("2026-12-28T12:09:59.999Z")).toISOString()).toBe(
      "2026-12-28T12:05:00.000Z",
    );
  });
});

describe("runChecks", () => {
  it("pings servers, stores complete check rows and refreshes daily stats", async () => {
    const repo = new MemoryRepository([
      server("s1", "java"),
      server("s2", "bedrock"),
      server("s3", "java"),
    ]);
    const calls: Array<{ target: PingTarget; timeoutMs: number }> = [];
    const results = new Map<string, CheckResult>([
      ["s1", onlineResult(10)],
      ["s2", onlineResult(3, 50)],
      ["s3", offlineResult(null)],
    ]);

    const summary = await runChecks({
      repository: repo,
      now: () => NOW,
      ping: async (target, timeoutMs) => {
        calls.push({ target, timeoutMs });
        return results.get(target.id) as CheckResult;
      },
    });

    expect(summary).toMatchObject({
      serversTotal: 3,
      checksSaved: 3,
      onlineCount: 2,
      offlineCount: 1,
      errors: 0,
      deletedOldChecks: 0,
    });
    expect(calls.map((c) => c.target.edition).sort()).toEqual(["bedrock", "java", "java"]);
    expect(calls.every((c) => c.timeoutMs === 5000)).toBe(true);
    expect(repo.saveCalls).toBe(1);

    const s1 = repo.checks.get("s1|2026-12-28T12:00:00.000Z");
    expect(s1).toEqual({
      serverId: "s1",
      bucketAt: "2026-12-28T12:00:00.000Z",
      checkedAt: "2026-12-28T12:03:45.000Z",
      online: true,
      playersOnline: 10,
      playersMax: 20,
      latencyMs: 42,
      version: "1.21",
      motd: "Hello",
    });

    const s3 = repo.checks.get("s3|2026-12-28T12:00:00.000Z");
    expect(s3).toMatchObject({
      online: false,
      playersOnline: null,
      playersMax: null,
      latencyMs: null,
      version: null,
      motd: null,
    });

    expect(repo.daily.get("s1|2026-12-28")).toEqual({
      serverId: "s1",
      day: "2026-12-28",
      checksTotal: 1,
      checksOnline: 1,
      avgPlayers: 10,
      peakPlayers: 10,
    });
    expect(repo.daily.get("s3|2026-12-28")).toEqual({
      serverId: "s3",
      day: "2026-12-28",
      checksTotal: 1,
      checksOnline: 0,
      avgPlayers: 0,
      peakPlayers: 0,
    });
  });

  it("is idempotent inside the same 5-minute bucket and aggregates distinct buckets", async () => {
    const repo = new MemoryRepository([server("s1")]);
    let now = new Date("2026-12-28T12:03:00.000Z");
    let players = 10;

    const run = () =>
      runChecks({
        repository: repo,
        now: () => now,
        ping: async () => onlineResult(players),
      });

    await run();
    now = new Date("2026-12-28T12:04:30.000Z");
    players = 20;
    await run();

    expect(repo.checks.size).toBe(1);
    expect(repo.saveCalls).toBe(2);
    expect(repo.daily.get("s1|2026-12-28")).toMatchObject({
      checksTotal: 1,
      checksOnline: 1,
      avgPlayers: 20,
      peakPlayers: 20,
    });

    now = new Date("2026-12-28T12:06:00.000Z");
    players = 30;
    await run();
    expect(repo.checks.size).toBe(2);
    expect(repo.daily.get("s1|2026-12-28")).toMatchObject({
      checksTotal: 2,
      checksOnline: 2,
      avgPlayers: 25,
      peakPlayers: 30,
    });
  });

  it("records offline check and continues when a ping throws", async () => {
    const repo = new MemoryRepository([server("s1"), server("s2"), server("s3")]);
    const summary = await runChecks({
      repository: repo,
      now: () => NOW,
      ping: async (target) => {
        if (target.id === "s1") throw new Error("boom");
        if (target.id === "s2") return offlineResult(null);
        return onlineResult(5);
      },
    });

    expect(summary).toMatchObject({
      serversTotal: 3,
      checksSaved: 3,
      onlineCount: 1,
      offlineCount: 2,
      errors: 1,
    });
    expect(repo.checks.size).toBe(3);
    expect(repo.checks.get("s1|2026-12-28T12:00:00.000Z")?.online).toBe(false);
    expect(repo.checks.get("s2|2026-12-28T12:00:00.000Z")?.online).toBe(false);
    expect(repo.checks.get("s3|2026-12-28T12:00:00.000Z")?.online).toBe(true);
  });

  it("uses the repository atomic daily refresh instead of reading and upserting stats", async () => {
    const base = new MemoryRepository([server("s1"), server("s2")]);
    const refreshCalls: Array<[string, string]> = [];
    const listSpy = vi.spyOn(base, "listChecksForDay");
    const upsertSpy = vi.spyOn(base, "upsertDailyStats");
    const repo = Object.assign(base, {
      refreshDailyStats: async (serverId: string, day: string) => {
        refreshCalls.push([serverId, day]);
      },
    });

    await runChecks({
      repository: repo,
      now: () => NOW,
      ping: async () => onlineResult(5),
    });

    expect(refreshCalls.sort()).toEqual([
      ["s1", "2026-12-28"],
      ["s2", "2026-12-28"],
    ]);
    expect(listSpy).not.toHaveBeenCalled();
    expect(upsertSpy).not.toHaveBeenCalled();
  });

  it("deletes raw checks older than 30 days and keeps newer ones", async () => {
    const repo = new MemoryRepository([server("s1")]);
    const oldRow: CheckRow = {
      serverId: "s1",
      bucketAt: "2026-11-27T11:55:00.000Z",
      checkedAt: "2026-11-27T11:59:00.000Z",
      online: true,
      playersOnline: 1,
      playersMax: 2,
      latencyMs: 10,
      version: null,
      motd: null,
    };
    repo.checks.set("s1|old", oldRow);

    const summary = await runChecks({
      repository: repo,
      now: () => NOW,
      ping: async () => onlineResult(1),
    });

    expect(summary.deletedOldChecks).toBe(1);
    expect(repo.deleteCutoffs).toHaveLength(1);
    expect(repo.deleteCutoffs[0].toISOString()).toBe("2026-11-28T12:03:45.000Z");
    expect(repo.checks.has("s1|old")).toBe(false);
    expect(repo.checks.size).toBe(1);
  });

  it("limits concurrency while processing all servers", async () => {
    const servers = Array.from({ length: 20 }, (_, i) => server(`s${i}`));
    const repo = new MemoryRepository(servers);
    let active = 0;
    let maxActive = 0;

    const summary = await runChecks({
      repository: repo,
      now: () => NOW,
      concurrency: 5,
      ping: async () => {
        active += 1;
        if (active > maxActive) maxActive = active;
        await new Promise((resolve) => setTimeout(resolve, 5));
        active -= 1;
        return onlineResult(1);
      },
    });

    expect(summary.checksSaved).toBe(20);
    expect(repo.checks.size).toBe(20);
    expect(maxActive).toBeLessThanOrEqual(5);
    expect(maxActive).toBeGreaterThanOrEqual(2);
  });

  it("limits concurrency to 10 by default for large server lists", async () => {
    const servers = Array.from({ length: 25 }, (_, i) => server(`default-${i}`));
    const repo = new MemoryRepository(servers);
    let active = 0;
    let maxActive = 0;

    const summary = await runChecks({
      repository: repo,
      now: () => NOW,
      ping: async () => {
        active += 1;
        if (active > maxActive) maxActive = active;
        await new Promise((resolve) => setTimeout(resolve, 5));
        active -= 1;
        return onlineResult(1);
      },
    });

    expect(summary.checksSaved).toBe(25);
    expect(repo.checks.size).toBe(25);
    expect(maxActive).toBeLessThanOrEqual(10);
    expect(maxActive).toBeGreaterThan(1);
  });

  it("saves checks in batches of at most 500 rows", async () => {
    const servers = Array.from({ length: 501 }, (_, i) => server(`batch-${i}`));
    const repo = new MemoryRepository(servers);
    const batchSizes: number[] = [];
    const originalSaveChecks = repo.saveChecks.bind(repo);
    repo.saveChecks = async (rows) => {
      batchSizes.push(rows.length);
      await originalSaveChecks(rows);
    };

    const summary = await runChecks({
      repository: repo,
      now: () => NOW,
      ping: async () => onlineResult(1),
    });

    expect(summary.checksSaved).toBe(501);
    expect(batchSizes).toEqual([500, 1]);
    expect(repo.checks.size).toBe(501);
  });

  it("keeps one row and daily aggregate when cron runs overlap in the same bucket", async () => {
    const repo = new MemoryRepository([server("s1")]);
    const deps = {
      repository: repo,
      now: () => NOW,
      ping: async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
        return onlineResult(7);
      },
    };

    const [first, second] = await Promise.all([runChecks(deps), runChecks(deps)]);

    expect(first.checksSaved).toBe(1);
    expect(second.checksSaved).toBe(1);
    expect(repo.checks.size).toBe(1);
    expect(repo.daily.get("s1|2026-12-28")).toMatchObject({
      checksTotal: 1,
      checksOnline: 1,
      avgPlayers: 7,
      peakPlayers: 7,
    });
  });

  it("handles an empty server list and still cleans up old checks", async () => {
    const repo = new MemoryRepository([]);
    const summary = await runChecks({
      repository: repo,
      now: () => NOW,
      ping: async () => onlineResult(1),
    });
    expect(summary).toMatchObject({
      serversTotal: 0,
      checksSaved: 0,
      onlineCount: 0,
      offlineCount: 0,
      errors: 0,
    });
    expect(repo.saveCalls).toBe(0);
    expect(repo.deleteCutoffs).toHaveLength(1);
  });
});
