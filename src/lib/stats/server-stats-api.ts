import { createAdminClient } from "@/lib/supabase/admin";
import type { AggregatedPeriod, Period } from "./aggregate";
import { parseStatsPeriod } from "./server-stats";
import { loadApprovedServerStats } from "./server-stats-repository";

export interface ServerStatsHandlerDeps {
  loadStats?: (slug: string, period: Period, now: Date) => Promise<AggregatedPeriod | null>;
  now?: () => Date;
}

function json(data: unknown, status: number, headers?: HeadersInit): Response {
  return Response.json(data, { status, headers });
}

export async function handleServerStats(
  slug: string,
  request: Request,
  deps: ServerStatsHandlerDeps = {},
): Promise<Response> {
  const parsed = parseStatsPeriod(new URL(request.url).searchParams.get("period"));
  if (!parsed.ok) return json({ error: "Некорректный период" }, 400);

  const now = (deps.now ?? (() => new Date()))();
  const loadStats =
    deps.loadStats ??
    ((serverSlug: string, period: Period, at: Date) =>
      loadApprovedServerStats(createAdminClient(), serverSlug, period, at));

  try {
    const stats = await loadStats(slug, parsed.period, now);
    if (!stats) return json({ error: "Сервер не найден" }, 404);
    return json(stats, 200, { "Cache-Control": "no-store" });
  } catch (error) {
    console.error("Server stats load failed:", error instanceof Error ? error.message : error);
    return json({ error: "Не удалось загрузить статистику" }, 500);
  }
}
