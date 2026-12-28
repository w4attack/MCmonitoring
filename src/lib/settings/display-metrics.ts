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

export const DISPLAY_METRIC_OPTIONS = [
  {
    key: "uptime",
    label: "Аптайм",
    description: "Процент доступности сервера в каталоге и на графиках.",
  },
  {
    key: "avgPlayers",
    label: "Средний онлайн",
    description: "Среднее число игроков в каталоге и на графиках.",
  },
  {
    key: "peakPlayers",
    label: "Пик онлайна",
    description: "Максимальное число игроков на графиках сервера.",
  },
  {
    key: "playersCount",
    label: "Игроки онлайн",
    description: "Текущее число игроков в каталоге и на странице сервера.",
  },
  {
    key: "lastCheck",
    label: "Последняя проверка",
    description: "Время последней проверки на странице сервера.",
  },
] as const satisfies readonly { key: keyof DisplayMetrics; label: string; description: string }[];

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
