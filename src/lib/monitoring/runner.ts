import { pingBedrock } from "@/lib/minecraft/bedrock";
import { pingJava } from "@/lib/minecraft/java";
import type { CheckResult } from "@/lib/minecraft/types";
import { offlineResult } from "@/lib/minecraft/types";
import type { Edition } from "@/lib/validation/server-schema";
import { buildDailyStats, type CheckSample, type DailyStatRow } from "@/lib/stats/aggregate";

export interface ServerTarget {
  id: string;
  ip: string;
  port: number;
  edition: Edition;
}

export type PingTarget = ServerTarget;

export type PingFn = (target: ServerTarget, timeoutMs: number) => Promise<CheckResult>;

export interface CheckRow {
  serverId: string;
  bucketAt: string;
  checkedAt: string;
  online: boolean;
  playersOnline: number | null;
  playersMax: number | null;
  latencyMs: number | null;
  version: string | null;
  motd: string | null;
}

export interface MonitoringRepository {
  listApprovedServers(): Promise<ServerTarget[]>;
  saveChecks(rows: CheckRow[]): Promise<void>;
  listChecksForDay(serverId: string, day: string): Promise<CheckSample[]>;
  upsertDailyStats(rows: Array<DailyStatRow & { serverId: string }>): Promise<void>;
  refreshDailyStats?(serverId: string, day: string): Promise<void>;
  deleteChecksBefore(cutoff: Date): Promise<number>;
}

export interface RunChecksOptions {
  repository: MonitoringRepository;
  ping?: PingFn;
  now?: () => Date;
  concurrency?: number;
  timeoutMs?: number;
  retentionDays?: number;
}

export interface RunChecksSummary {
  serversTotal: number;
  checksSaved: number;
  onlineCount: number;
  offlineCount: number;
  errors: number;
  deletedOldChecks: number;
  durationMs: number;
}

const BUCKET_MS = 5 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const SAVE_BATCH_SIZE = 500;

export function bucketAt(date: Date): Date {
  return new Date(Math.floor(date.getTime() / BUCKET_MS) * BUCKET_MS);
}

function defaultPing(target: ServerTarget, timeoutMs: number): Promise<CheckResult> {
  if (target.edition === "bedrock") {
    return pingBedrock(target.ip, target.port, timeoutMs);
  }
  return pingJava(target.ip, target.port, timeoutMs);
}

function chunk<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    result.push(items.slice(i, i + size));
  }
  return result;
}

export async function runChecks(options: RunChecksOptions): Promise<RunChecksSummary> {
  const {
    repository,
    ping = defaultPing,
    now = () => new Date(),
    concurrency = 10,
    timeoutMs = 5000,
    retentionDays = 30,
  } = options;

  const runStartedAt = now();
  const servers = await repository.listApprovedServers();
  const rows: CheckRow[] = [];
  let onlineCount = 0;
  let offlineCount = 0;
  let errors = 0;

  const limit = Math.max(1, Math.floor(concurrency));
  let nextIndex = 0;

  const worker = async () => {
    for (;;) {
      const index = nextIndex;
      nextIndex += 1;
      if (index >= servers.length) return;
      const target = servers[index];

      let result: CheckResult;
      try {
        result = await ping(target, timeoutMs);
      } catch {
        errors += 1;
        result = offlineResult(null);
      }

      const checkedAt = now();
      const row: CheckRow = {
        serverId: target.id,
        bucketAt: bucketAt(checkedAt).toISOString(),
        checkedAt: checkedAt.toISOString(),
        online: result.online,
        playersOnline: result.playersOnline,
        playersMax: result.playersMax,
        latencyMs: result.latencyMs,
        version: result.version,
        motd: result.motd,
      };
      rows.push(row);
      if (row.online) onlineCount += 1;
      else offlineCount += 1;
    }
  };

  const workerCount = Math.min(limit, servers.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  for (const batch of chunk(rows, SAVE_BATCH_SIZE)) {
    await repository.saveChecks(batch);
  }

  const affectedDays = new Map<string, { serverId: string; day: string }>();
  for (const row of rows) {
    const day = row.checkedAt.slice(0, 10);
    affectedDays.set(`${row.serverId}|${day}`, { serverId: row.serverId, day });
  }

  if (repository.refreshDailyStats) {
    for (const { serverId, day } of affectedDays.values()) {
      await repository.refreshDailyStats(serverId, day);
    }
  } else {
    const dailyRows: Array<DailyStatRow & { serverId: string }> = [];
    for (const { serverId, day } of affectedDays.values()) {
      const samples = await repository.listChecksForDay(serverId, day);
      const daily = buildDailyStats(samples).find((row) => row.day === day);
      if (daily) {
        dailyRows.push({ serverId, ...daily });
      }
    }
    if (dailyRows.length > 0) {
      await repository.upsertDailyStats(dailyRows);
    }
  }

  const cutoff = new Date(runStartedAt.getTime() - retentionDays * DAY_MS);
  const deletedOldChecks = await repository.deleteChecksBefore(cutoff);

  return {
    serversTotal: servers.length,
    checksSaved: rows.length,
    onlineCount,
    offlineCount,
    errors,
    deletedOldChecks,
    durationMs: Math.max(0, now().getTime() - runStartedAt.getTime()),
  };
}
