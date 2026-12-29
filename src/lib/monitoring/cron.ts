import type { MonitoringRepository, RunChecksOptions, RunChecksSummary } from "@/lib/monitoring/runner";
import { runChecks } from "@/lib/monitoring/runner";
import { createSupabaseMonitoringRepository } from "@/lib/monitoring/supabase-repository";
import { safeEqualString } from "@/lib/security/secrets";
import { createAdminClient } from "@/lib/supabase/admin";

export interface CronDeps {
  run?: (options: RunChecksOptions) => Promise<RunChecksSummary>;
  createRepository?: () => MonitoringRepository;
  now?: () => Date;
}

function json(data: unknown, status: number): Response {
  return Response.json(data, { status });
}

export async function handleCronCheck(request: Request, deps: CronDeps = {}): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return json({ error: "CRON_SECRET is not configured" }, 500);
  }

  const authorization = request.headers.get("authorization") ?? "";
  if (!safeEqualString(authorization, `Bearer ${secret}`)) {
    return json({ error: "Unauthorized" }, 401);
  }

  const run = deps.run ?? runChecks;
  const createRepository =
    deps.createRepository ??
    (() => createSupabaseMonitoringRepository(createAdminClient()));

  try {
    const summary = await run({ repository: createRepository(), now: deps.now });
    return json(summary, 200);
  } catch (error) {
    console.error("Cron check failed:", error instanceof Error ? error.message : error);
    return json({ error: "Check run failed" }, 500);
  }
}
