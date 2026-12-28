export interface DisplayMetrics {
  uptime: boolean;
  avgPlayers: boolean;
  peakPlayers: boolean;
  playersCount: boolean;
  lastCheck: boolean;
}

export const DEFAULT_DISPLAY_METRICS: DisplayMetrics = {
  uptime: true,
  avgPlayers: true,
  peakPlayers: true,
  playersCount: true,
  lastCheck: true,
};

const KEYS = [
  "uptime",
  "avgPlayers",
  "peakPlayers",
  "playersCount",
  "lastCheck",
] as const satisfies readonly (keyof DisplayMetrics)[];

export function parseDisplayMetrics(value: unknown): DisplayMetrics {
  const source =
    value !== null && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  const result = { ...DEFAULT_DISPLAY_METRICS };
  for (const key of KEYS) {
    if (typeof source[key] === "boolean") {
      result[key] = source[key];
    }
  }
  return result;
}

export interface VisibleChartMetrics {
  uptime: boolean;
  avgPlayers: boolean;
  peakPlayers: boolean;
  any: boolean;
}

export function getVisibleChartMetrics(metrics: DisplayMetrics): VisibleChartMetrics {
  const uptime = Boolean(metrics.uptime);
  const avgPlayers = Boolean(metrics.avgPlayers);
  const peakPlayers = Boolean(metrics.peakPlayers);
  return {
    uptime,
    avgPlayers,
    peakPlayers,
    any: uptime || avgPlayers || peakPlayers,
  };
}
