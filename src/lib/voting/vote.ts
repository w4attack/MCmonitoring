import { createHmac } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { createMemoryRateLimiter, type RateLimiter } from "@/lib/rate-limit/limiter";
import { createSupabaseVoteRepository } from "./repository";
import { getUtcDay } from "@/lib/utc";

export interface VoteRepository {
  isApprovedServer(serverId: string): Promise<boolean>;
  recordVote(input: {
    serverId: string;
    voterHash: string;
    day: string;
  }): Promise<{ duplicate: boolean }>;
  countVotesToday(serverId: string, day: string): Promise<number>;
}

export interface VoteDeps {
  createRepository?: () => VoteRepository;
  getSecret?: () => string | undefined;
  now?: () => Date;
  getClientIp?: (headers: Headers) => string;
  rateLimiter?: RateLimiter;
}

export const VOTE_RATE_LIMIT = { limit: 10, windowMs: 60_000 } as const;

const defaultRateLimiter = createMemoryRateLimiter(VOTE_RATE_LIMIT);

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function json(data: unknown, status: number, headers?: HeadersInit): Response {
  return Response.json(data, { status, headers });
}

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 100);
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 100);
  return "unknown";
}

export function hashVoterIp(ip: string, day: string, secret: string): string {
  if (!secret) throw new Error("Voting secret is required");
  return createHmac("sha256", secret)
    .update(`${ip.trim().toLowerCase()}|${day.trim()}`)
    .digest("hex");
}

export function parseVoteInput(
  input: unknown,
): { success: true; serverId: string } | { success: false } {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { success: false };
  const serverId = (input as Record<string, unknown>).serverId;
  if (typeof serverId !== "string" || !UUID_PATTERN.test(serverId)) return { success: false };
  return { success: true, serverId };
}

export async function handleVote(request: Request, deps: VoteDeps = {}): Promise<Response> {
  const now = (deps.now ?? (() => new Date()))();
  const ip = (deps.getClientIp ?? getClientIp)(request.headers);
  const limit = (deps.rateLimiter ?? defaultRateLimiter).check(ip, now);
  if (!limit.allowed) {
    return json(
      { error: "Слишком много запросов. Попробуйте немного позже.", code: "rate_limited" },
      429,
      { "Retry-After": String(limit.retryAfterSeconds) },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return json({ error: "Некорректный запрос" }, 400);
  }

  const parsed = parseVoteInput(rawBody);
  if (!parsed.success) {
    return json({ error: "Некорректный идентификатор сервера" }, 400);
  }

  const getSecret =
    deps.getSecret ??
    (() => process.env.VOTE_HASH_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY);
  const secret = getSecret();
  if (!secret) {
    console.error("Vote failed: voting secret is not configured");
    return json({ error: "Сервис голосования недоступен" }, 500);
  }

  const day = getUtcDay(now);
  const voterHash = hashVoterIp(ip, day, secret);

  try {
    const createRepository =
      deps.createRepository ?? (() => createSupabaseVoteRepository(createAdminClient()));
    const repository = createRepository();

    const approved = await repository.isApprovedServer(parsed.serverId);
    if (!approved) return json({ error: "Сервер не найден" }, 404);

    const result = await repository.recordVote({
      serverId: parsed.serverId,
      voterHash,
      day,
    });
    if (result.duplicate) {
      return json(
        { error: "Вы уже голосовали за этот сервер сегодня.", code: "already_voted" },
        409,
      );
    }

    const votesToday = await repository.countVotesToday(parsed.serverId, day);
    return json({ ok: true, votesToday }, 200);
  } catch (error) {
    console.error("Vote failed:", error instanceof Error ? error.message : error);
    return json({ error: "Не удалось сохранить голос. Попробуйте позже." }, 500);
  }
}
