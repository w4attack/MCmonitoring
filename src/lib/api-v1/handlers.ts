import { hashApiKey } from "@/lib/api-keys";
import { createDurableRateLimiter } from "@/lib/rate-limit/durable";
import type { RateLimiter } from "@/lib/rate-limit/limiter";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUtcDay } from "@/lib/utc";
import { parsePagination } from "./params";
import { createApiV1Repository } from "./repository";
import type { ApiKeyRecord, ApiV1Repository } from "./types";

export const API_RATE_LIMIT = { limit: 300, windowMs: 60 * 60 * 1000 } as const;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "X-API-Key",
} as const;

const INTERNAL_ERROR = "Не удалось обработать запрос. Попробуйте позже.";
const defaultRateLimiter = createDurableRateLimiter(API_RATE_LIMIT, "api");

export interface ApiV1HandlerDeps {
  createRepository?: () => ApiV1Repository;
  rateLimiter?: RateLimiter;
  now?: () => Date;
}

type AuthResult =
  | { ok: true; repo: ApiV1Repository; key: ApiKeyRecord }
  | { ok: false; response: Response };

function json(data: unknown, status: number, extraHeaders: Record<string, string> = {}): Response {
  const headers = new Headers({ ...CORS_HEADERS, "Cache-Control": "no-store" });
  for (const [name, value] of Object.entries(extraHeaders)) {
    headers.set(name, value);
  }
  return Response.json(data, { status, headers });
}

function logError(scope: string, error: unknown): void {
  console.error(`Public API ${scope} failed:`, error instanceof Error ? error.message : error);
}

export function preflightResponse(): Response {
  return new Response(null, {
    status: 204,
    headers: { ...CORS_HEADERS, "Cache-Control": "no-store" },
  });
}

async function authorizeRequest(
  request: Request,
  deps: ApiV1HandlerDeps,
): Promise<AuthResult> {
  const rawKey = request.headers.get("x-api-key")?.trim() ?? "";
  if (!rawKey) {
    return {
      ok: false,
      response: json({ error: "Требуется API-ключ в заголовке X-API-Key." }, 401),
    };
  }
  if (rawKey.length > 512) {
    return { ok: false, response: json({ error: "Недействительный API-ключ." }, 401) };
  }

  try {
    const repo = deps.createRepository
      ? deps.createRepository()
      : createApiV1Repository(createAdminClient());
    const key = await repo.findActiveKeyByHash(hashApiKey(rawKey));
    if (!key) {
      return { ok: false, response: json({ error: "Недействительный API-ключ." }, 401) };
    }
    return { ok: true, repo, key };
  } catch (error) {
    logError("authentication", error);
    return { ok: false, response: json({ error: INTERNAL_ERROR }, 500) };
  }
}

async function checkRateLimit(
  key: ApiKeyRecord,
  deps: ApiV1HandlerDeps,
  now: Date,
): Promise<Response | null> {
  const limiter = deps.rateLimiter ?? defaultRateLimiter;
  const result = await limiter.check(`api-key:${key.id}`, now);
  if (result.allowed) return null;
  return json(
    { error: "Превышен лимит запросов. Попробуйте позже.", code: "rate_limited" },
    429,
    { "Retry-After": String(result.retryAfterSeconds) },
  );
}

async function finishSuccess(
  data: unknown,
  repo: ApiV1Repository,
  key: ApiKeyRecord,
  now: Date,
): Promise<Response> {
  try {
    await repo.incrementUsage(key.id, getUtcDay(now));
  } catch (error) {
    logError("usage increment", error);
    return json({ error: INTERNAL_ERROR }, 500);
  }
  return json(data, 200);
}

export async function handleListServers(
  request: Request,
  deps: ApiV1HandlerDeps = {},
): Promise<Response> {
  const auth = await authorizeRequest(request, deps);
  if (!auth.ok) return auth.response;

  const now = (deps.now ?? (() => new Date()))();
  const rateLimited = await checkRateLimit(auth.key, deps, now);
  if (rateLimited) return rateLimited;

  const { searchParams } = new URL(request.url);
  const pagination = parsePagination(searchParams);
  if (!pagination.ok) {
    return json({ error: "Некорректные параметры запроса", errors: pagination.errors }, 400);
  }

  let result;
  try {
    result = await auth.repo.listServers({
      limit: pagination.value.limit,
      offset: pagination.value.offset,
      now,
    });
  } catch (error) {
    logError("list", error);
    return json({ error: INTERNAL_ERROR }, 500);
  }
  return finishSuccess(result, auth.repo, auth.key, now);
}

export async function handleGetServer(
  slug: string,
  request: Request,
  deps: ApiV1HandlerDeps = {},
): Promise<Response> {
  const auth = await authorizeRequest(request, deps);
  if (!auth.ok) return auth.response;

  const now = (deps.now ?? (() => new Date()))();
  const rateLimited = await checkRateLimit(auth.key, deps, now);
  if (rateLimited) return rateLimited;

  let result;
  try {
    result = await auth.repo.getServerBySlug(slug, now);
  } catch (error) {
    logError("detail", error);
    return json({ error: INTERNAL_ERROR }, 500);
  }
  if (!result) {
    return json({ error: "Сервер не найден." }, 404);
  }
  return finishSuccess(result, auth.repo, auth.key, now);
}
