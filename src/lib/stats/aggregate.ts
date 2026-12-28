export type Period = "day" | "week" | "month";

export interface CheckSample {
  checkedAt: Date | string;
  online: boolean;
  playersOnline: number | null;
}

export interface PeriodSummary {
  uptime: number | null;
  avgPlayers: number | null;
  peakPlayers: number | null;
  checksTotal: number;
  checksOnline: number;
}

export interface BucketStats extends PeriodSummary {
  bucketStart: string;
}

export interface AggregatedPeriod {
  period: Period;
  buckets: BucketStats[];
  summary: PeriodSummary;
}

export interface DailyStatRow {
  day: string;
  checksTotal: number;
  checksOnline: number;
  avgPlayers: number;
  peakPlayers: number;
}

interface Acc {
  total: number;
  online: number;
  playersSum: number;
  peak: number;
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

function createAcc(): Acc {
  return { total: 0, online: 0, playersSum: 0, peak: 0 };
}

function addSample(acc: Acc, sample: CheckSample): void {
  acc.total += 1;
  if (!sample.online) return;
  acc.online += 1;
  const players =
    typeof sample.playersOnline === "number" &&
    Number.isFinite(sample.playersOnline) &&
    sample.playersOnline > 0
      ? sample.playersOnline
      : 0;
  acc.playersSum += players;
  if (players > acc.peak) acc.peak = players;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function finalize(acc: Acc): PeriodSummary {
  if (acc.total === 0) {
    return {
      uptime: null,
      avgPlayers: null,
      peakPlayers: null,
      checksTotal: 0,
      checksOnline: 0,
    };
  }
  return {
    uptime: round1((acc.online / acc.total) * 100),
    avgPlayers: acc.online > 0 ? round1(acc.playersSum / acc.online) : 0,
    peakPlayers: acc.online > 0 ? acc.peak : 0,
    checksTotal: acc.total,
    checksOnline: acc.online,
  };
}

function toDate(value: Date | string): Date | null {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function utcHourStart(now: Date): number {
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), now.getUTCHours(), 0, 0, 0);
}

function utcDayStart(now: Date): number {
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0);
}

function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function windowStarts(period: Period, now: Date): number[] {
  if (period === "day") {
    const currentHour = utcHourStart(now);
    return Array.from({ length: 24 }, (_, i) => currentHour - (23 - i) * HOUR_MS);
  }
  const days = period === "week" ? 7 : 30;
  const today = utcDayStart(now);
  return Array.from({ length: days }, (_, i) => today - (days - 1 - i) * DAY_MS);
}

export function aggregateBuckets(
  samples: CheckSample[],
  period: Period,
  now: Date = new Date(),
): AggregatedPeriod {
  const starts = windowStarts(period, now);
  const accByKey = new Map<string, Acc>();
  const keyByStart = new Map<string, string>();

  for (const start of starts) {
    const startDate = new Date(start);
    const key = period === "day" ? startDate.toISOString() : dayKey(startDate);
    accByKey.set(key, createAcc());
    keyByStart.set(key, startDate.toISOString());
  }

  const summaryAcc = createAcc();

  for (const sample of samples) {
    const date = toDate(sample.checkedAt);
    if (!date) continue;
    const key = period === "day" ? `${dayKey(date)}T${String(date.getUTCHours()).padStart(2, "0")}:00:00.000Z` : dayKey(date);
    const acc = accByKey.get(key);
    if (!acc) continue;
    addSample(acc, sample);
    addSample(summaryAcc, sample);
  }

  const buckets: BucketStats[] = [];
  for (const [key, acc] of accByKey) {
    buckets.push({
      bucketStart: keyByStart.get(key) as string,
      ...finalize(acc),
    });
  }
  buckets.sort((a, b) => a.bucketStart.localeCompare(b.bucketStart));

  return {
    period,
    buckets,
    summary: finalize(summaryAcc),
  };
}

export function buildDailyStats(samples: CheckSample[]): DailyStatRow[] {
  const groups = new Map<string, Acc>();
  for (const sample of samples) {
    const date = toDate(sample.checkedAt);
    if (!date) continue;
    const day = dayKey(date);
    let acc = groups.get(day);
    if (!acc) {
      acc = createAcc();
      groups.set(day, acc);
    }
    addSample(acc, sample);
  }

  return Array.from(groups.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, acc]) => {
      const summary = finalize(acc);
      return {
        day,
        checksTotal: summary.checksTotal,
        checksOnline: summary.checksOnline,
        avgPlayers: summary.avgPlayers ?? 0,
        peakPlayers: summary.peakPlayers ?? 0,
      };
    });
}
