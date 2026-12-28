import type { AdminApiAuthResult } from "@/lib/auth/service";
import { createAdminClient } from "@/lib/supabase/admin";
import type { DisplayMetrics } from "./display-metrics";
import { saveDisplayMetrics } from "./repository";
import { parseDisplayMetricsInput } from "./validation";

export type AdminAuthorizer = () => Promise<AdminApiAuthResult>;

export interface DisplaySettingsHandlerDeps {
  authorize: AdminAuthorizer;
  save?: (metrics: DisplayMetrics) => Promise<unknown>;
}

function json(data: unknown, status: number): Response {
  return Response.json(data, { status });
}

async function authorizeRequest(
  authorize: AdminAuthorizer,
): Promise<{ authorized: true } | { authorized: false; response: Response }> {
  const auth = await authorize();
  if (!auth.ok) {
    return { authorized: false, response: json({ error: auth.error }, auth.status) };
  }
  return { authorized: true };
}

async function readJson(
  request: Request,
): Promise<{ ok: true; value: unknown } | { ok: false }> {
  try {
    return { ok: true, value: await request.json() };
  } catch {
    return { ok: false };
  }
}

export async function handleUpdateDisplaySettings(
  request: Request,
  deps: DisplaySettingsHandlerDeps,
): Promise<Response> {
  const auth = await authorizeRequest(deps.authorize);
  if (!auth.authorized) return auth.response;

  const body = await readJson(request);
  if (!body.ok) return json({ error: "Некорректный запрос" }, 400);

  const parsed = parseDisplayMetricsInput(body.value);
  if (!parsed.success) {
    return json({ error: "Проверьте правильность заполнения формы", errors: parsed.errors }, 400);
  }

  try {
    const save =
      deps.save ?? ((metrics: DisplayMetrics) => saveDisplayMetrics(createAdminClient(), metrics));
    await save(parsed.data);
    return json({ ok: true, metrics: parsed.data }, 200);
  } catch (error) {
    console.error(
      "Admin display settings update failed:",
      error instanceof Error ? error.message : error,
    );
    return json({ error: "Не удалось сохранить настройки. Попробуйте позже." }, 500);
  }
}
