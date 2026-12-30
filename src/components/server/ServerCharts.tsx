"use client";

import { useRef, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AggregatedPeriod, Period } from "@/lib/stats/aggregate";
import {
  buildChartPoints,
  formatAvgPlayers,
  formatPeakPlayers,
  formatUptime,
  isStatsPayload,
  STATS_PERIOD_LABELS,
  STATS_PERIODS,
  type ChartPoint,
} from "@/lib/stats/server-stats";
import {
  getVisibleChartMetrics,
  type DisplayMetrics,
} from "@/lib/settings/display-metrics";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/cn";

type ChartDataKey = "uptime" | "avgPlayers" | "peakPlayers";

interface ServerChartsProps {
  slug: string;
  initialStats: AggregatedPeriod;
  metrics: DisplayMetrics;
}

interface MetricChartProps {
  title: string;
  value: string;
  dataKey: ChartDataKey;
  color: string;
  points: ChartPoint[];
  period: Period;
  errorMessage: string;
}

function formatTooltipValue(value: number | string, dataKey: ChartDataKey): string {
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) return "—";
  if (dataKey === "uptime") return `${numeric.toFixed(1)}%`;
  if (dataKey === "avgPlayers") return numeric.toFixed(1);
  return String(Math.round(numeric));
}

function MetricChart({
  title,
  value,
  dataKey,
  color,
  points,
  period,
  errorMessage,
}: MetricChartProps) {
  const gradientId = `server-chart-${dataKey}`;
  const periodLabel = STATS_PERIOD_LABELS[period].toLowerCase();

  return (
    <Card className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-medium text-foreground">{title}</h3>
        <span className="text-sm font-semibold text-foreground">{value}</span>
      </div>
      <div
        className="h-56 w-full"
        role="img"
        aria-label={`График: ${title.toLowerCase()}, период — ${periodLabel}. ${errorMessage}`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.35} />
                <stop offset="100%" stopColor={color} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: "var(--color-muted)", fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: "var(--color-border)" }}
              minTickGap={24}
              interval="preserveStartEnd"
            />
            <YAxis
              width={dataKey === "uptime" ? 44 : 36}
              domain={dataKey === "uptime" ? [0, 100] : [0, "auto"]}
              ticks={dataKey === "uptime" ? [0, 25, 50, 75, 100] : undefined}
              allowDecimals={false}
              tick={{ fill: "var(--color-muted)", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(tick) =>
                dataKey === "uptime" ? `${Number(tick)}%` : String(tick)
              }
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "var(--color-surface)",
                border: "1px solid var(--color-border)",
                borderRadius: "0.75rem",
                color: "var(--color-foreground)",
                fontSize: "0.75rem",
              }}
              labelStyle={{ color: "var(--color-foreground)" }}
              itemStyle={{ color: "var(--color-foreground)" }}
              cursor={{ stroke: "var(--color-border)" }}
              formatter={(tooltipValue) => [
                formatTooltipValue(tooltipValue as number | string, dataKey),
                title,
              ]}
              labelFormatter={(_label, payload) => {
                const first = payload && payload[0];
                const point = first?.payload as ChartPoint | undefined;
                return point?.fullLabel ?? String(_label ?? "");
              }}
            />
            <Area
              type="monotone"
              dataKey={dataKey}
              stroke={color}
              strokeWidth={2}
              fill={`url(#${gradientId})`}
              dot={{ r: 2, strokeWidth: 0, fill: color }}
              activeDot={{ r: 4 }}
              connectNulls={false}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

function LoadingState() {
  return (
    <div aria-busy="true" aria-live="polite" className="space-y-3">
      <span className="sr-only">Загружаем статистику…</span>
      <div className="flex flex-wrap gap-3">
        <Skeleton className="h-20 min-w-40 flex-1" />
        <Skeleton className="h-20 min-w-40 flex-1" />
        <Skeleton className="h-20 min-w-40 flex-1" />
      </div>
      <Card>
        <Skeleton className="h-56 w-full" />
      </Card>
    </div>
  );
}

export function ServerCharts({ slug, initialStats, metrics }: ServerChartsProps) {
  const [period, setPeriod] = useState<Period>("day");
  const [statsByPeriod, setStatsByPeriod] = useState<Partial<Record<Period, AggregatedPeriod>>>({
    day: initialStats,
  });
  const [loadingPeriod, setLoadingPeriod] = useState<Period | null>(null);
  const [error, setError] = useState<string | null>(null);
  const requestSeq = useRef(0);

  const visible = getVisibleChartMetrics(metrics);
  const currentStats = statsByPeriod[period] ?? null;
  const showLoading = loadingPeriod === period && currentStats === null;

  async function loadPeriod(target: Period, seq: number): Promise<void> {
    setLoadingPeriod(target);
    try {
      const response = await fetch(
        `/api/servers/${encodeURIComponent(slug)}/stats?period=${target}`,
        { cache: "no-store" },
      );
      let payload: unknown = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok) throw new Error("stats request failed");
      if (!isStatsPayload(payload) || payload.period !== target) {
        throw new Error("invalid stats payload");
      }
      if (seq !== requestSeq.current) return;
      setStatsByPeriod((prev) => ({ ...prev, [target]: payload }));
    } catch {
      if (seq === requestSeq.current) {
        setError("Не удалось загрузить статистику. Попробуйте ещё раз.");
      }
    } finally {
      if (seq === requestSeq.current) setLoadingPeriod(null);
    }
  }

  function selectPeriod(next: Period): void {
    const seq = ++requestSeq.current;
    setPeriod(next);
    setError(null);
    setLoadingPeriod(null);
    if (statsByPeriod[next]) return;
    void loadPeriod(next, seq);
  }

  const points = currentStats ? buildChartPoints(currentStats.buckets, period) : [];

  return (
    <section aria-labelledby="server-stats-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="server-stats-heading" className="text-lg font-semibold text-foreground">
          Статистика
        </h2>
        <div
          role="group"
          aria-label="Период статистики"
          className="inline-flex rounded-xl border border-border bg-surface p-1"
        >
          {STATS_PERIODS.map((item) => {
            const active = item === period;
            return (
              <button
                key={item}
                type="button"
                aria-pressed={active}
                onClick={() => selectPeriod(item)}
                className={cn(
                  "min-h-9 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary",
                  active
                    ? "bg-primary text-background"
                    : "text-muted hover:bg-background/60 hover:text-foreground",
                )}
              >
                {STATS_PERIOD_LABELS[item]}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <Alert variant="error" title="Не удалось загрузить статистику">
          <div className="space-y-2">
            <p>{error}</p>
            <Button variant="secondary" size="sm" onClick={() => selectPeriod(period)}>
              Повторить
            </Button>
          </div>
        </Alert>
      )}

      {showLoading && <LoadingState />}

      {!showLoading && currentStats && (
        <>
          <div className="flex flex-wrap gap-3">
            {visible.uptime && (
              <Card key="uptime" className="min-w-40 flex-1 space-y-1">
                <p className="text-xs text-muted">Аптайм</p>
                <p className="font-mono text-xl font-semibold text-foreground">
                  {formatUptime(currentStats.summary.uptime)}
                </p>
              </Card>
            )}
            {visible.avgPlayers && (
              <Card key="avgPlayers" className="min-w-40 flex-1 space-y-1">
                <p className="text-xs text-muted">Средний онлайн</p>
                <p className="font-mono text-xl font-semibold text-foreground">
                  {formatAvgPlayers(currentStats.summary.avgPlayers)}
                </p>
              </Card>
            )}
            {visible.peakPlayers && (
              <Card key="peakPlayers" className="min-w-40 flex-1 space-y-1">
                <p className="text-xs text-muted">Пик онлайна</p>
                <p className="font-mono text-xl font-semibold text-foreground">
                  {formatPeakPlayers(currentStats.summary.peakPlayers)}
                </p>
              </Card>
            )}
          </div>

          {currentStats.summary.checksTotal === 0 ? (
            <Card className="space-y-1">
              <p className="text-base font-medium text-foreground">
                нет данных за выбранный период
              </p>
              <p className="text-sm text-muted">
                Проверок за это время ещё не было. Выберите другой период или загляните позже.
              </p>
            </Card>
          ) : (
            <div className="space-y-3">
              {visible.uptime && (
                <MetricChart
                  title="Аптайм"
                  value={formatUptime(currentStats.summary.uptime)}
                  dataKey="uptime"
                  color="var(--color-primary)"
                  points={points}
                  period={period}
                  errorMessage="Значение — доля успешных проверок за период."
                />
              )}
              {visible.avgPlayers && (
                <MetricChart
                  title="Средний онлайн"
                  value={formatAvgPlayers(currentStats.summary.avgPlayers)}
                  dataKey="avgPlayers"
                  color="var(--color-secondary)"
                  points={points}
                  period={period}
                  errorMessage="Значение — среднее число игроков онлайн."
                />
              )}
              {visible.peakPlayers && (
                <MetricChart
                  title="Пик онлайна"
                  value={formatPeakPlayers(currentStats.summary.peakPlayers)}
                  dataKey="peakPlayers"
                  color="var(--color-gold)"
                  points={points}
                  period={period}
                  errorMessage="Значение — максимальное число игроков онлайн."
                />
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
