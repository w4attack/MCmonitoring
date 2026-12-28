import type { AggregatedPeriod, BucketStats, Period } from "./aggregate";

export const STATS_PERIODS = ["day", "week", "month"] as const satisfies readonly Period[];

export const STATS_PERIOD_LABELS: Record<Period, string> = {
  day: "День",
  week: "Неделя",
  month: "Месяц",
};

export type ParseStatsPeriodResult =
  | { ok: true; period: Period }
  | { ok: false };

export function parseStatsPeriod(value: string | null | undefined): ParseStatsPeriodResult {
  if (value === null || value === undefined) return { ok: true, period: "day" };
  const trimmed = value.trim();
  if (!trimmed) return { ok: true, period: "day" };
  if (trimmed === "day" || trimmed === "week" || trimmed === "month") {
    return { ok: true, period: trimmed };
  }
  return { ok: false };
}

export function isStatsPayload(value: unknown): value is AggregatedPeriod {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  if (candidate.period !== "day" && candidate.period !== "week" && candidate.period !== "month") {
    return false;
  }
  if (!Array.isArray(candidate.buckets)) return false;
  return (
    candidate.summary !== null &&
    typeof candidate.summary === "object" &&
    !Array.isArray(candidate.summary)
  );
}

export interface ChartPoint {
  label: string;
  fullLabel: string;
  uptime: number | null;
  avgPlayers: number | null;
  peakPlayers: number | null;
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function buildChartPoints(buckets: BucketStats[], period: Period): ChartPoint[] {
  return buckets.map((bucket) => {
    const date = new Date(bucket.bucketStart);
    const valid = !Number.isNaN(date.getTime());
    const values = {
      uptime: bucket.uptime,
      avgPlayers: bucket.avgPlayers,
      peakPlayers: bucket.peakPlayers,
    };

    if (!valid) {
      return {
        label: bucket.bucketStart,
        fullLabel: bucket.bucketStart,
        ...values,
      };
    }

    const day = pad2(date.getUTCDate());
    const month = pad2(date.getUTCMonth() + 1);
    const year = date.getUTCFullYear();

    if (period === "day") {
      const hours = pad2(date.getUTCHours());
      const minutes = pad2(date.getUTCMinutes());
      return {
        label: `${hours}:${minutes}`,
        fullLabel: `${day}.${month}.${year} ${hours}:${minutes} UTC`,
        ...values,
      };
    }

    return {
      label: `${day}.${month}`,
      fullLabel: `${day}.${month}.${year}`,
      ...values,
    };
  });
}

export function formatUptime(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "нет данных";
  return `${value.toFixed(1)}%`;
}

export function formatAvgPlayers(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "нет данных";
  return value.toFixed(1);
}

export function formatPeakPlayers(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "нет данных";
  return String(Math.round(value));
}
