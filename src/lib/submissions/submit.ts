import { randomBytes } from "node:crypto";
import { getRequestUser as defaultGetRequestUser } from "@/lib/accounts/guard";
import type { PublicUser } from "@/lib/accounts/types";
import { getClientIp } from "@/lib/http/client-ip";
import { readJsonBody, readJsonErrorResponse } from "@/lib/http/read-json";
import { createDurableRateLimiter } from "@/lib/rate-limit/durable";
import type { RateLimiter } from "@/lib/rate-limit/limiter";
import { loadSubmissionContactMode } from "@/lib/settings/repository";
import type { SubmissionContactMode } from "@/lib/settings/submission-contact";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseServerForm, slugify } from "@/lib/validation/server-schema";
import { resolveSubmissionContactMode } from "./contact-policy";
import { createSupabaseSubmissionRepository } from "./repository";
import type { ServerSubmissionRepository, SubmissionSubmitter } from "./types";

export type {
  InsertPendingResult,
  ServerSubmissionRepository,
  SubmissionSubmitter,
} from "./types";

export interface SubmissionDeps {
  createRepository?: () => ServerSubmissionRepository;
  getClientIp?: (headers: Headers) => string;
  now?: () => Date;
  rateLimiter?: RateLimiter;
  getRequestUser?: () => Promise<PublicUser | null>;
  loadContactMode?: () => Promise<SubmissionContactMode>;
}

export const SUBMISSION_RATE_LIMIT = { limit: 3, windowMs: 60 * 60 * 1000 } as const;

const defaultRateLimiter = createDurableRateLimiter(SUBMISSION_RATE_LIMIT, "submission");

const defaultLoadContactMode = (): Promise<SubmissionContactMode> =>
  loadSubmissionContactMode(createAdminClient());

const DUPLICATE_MESSAGE = "Сервер с таким IP и портом уже добавлен.";
const SUBMISSION_FAILED_MESSAGE = "Не удалось отправить заявку. Попробуйте позже.";
const CONTACT_MODE_FAILED_MESSAGE = "Не удалось проверить настройки заявки. Попробуйте позже.";

function json(data: unknown, status: number, headers?: HeadersInit): Response {
  return Response.json(data, { status, headers });
}

function duplicateResponse(): Response {
  return json({ error: DUPLICATE_MESSAGE, code: "duplicate_server" }, 409);
}

async function chooseSlug(
  repository: ServerSubmissionRepository,
  name: string,
): Promise<string> {
  const base = slugify(name);
  if (!(await repository.slugExists(base))) return base;
  for (let index = 2; index <= 20; index += 1) {
    const candidate = `${base}-${index}`;
    if (!(await repository.slugExists(candidate))) return candidate;
  }
  return `${base}-${randomBytes(3).toString("hex")}`;
}

export async function handleSubmission(
  request: Request,
  deps: SubmissionDeps = {},
): Promise<Response> {
  const now = (deps.now ?? (() => new Date()))();
  const ip = (deps.getClientIp ?? getClientIp)(request.headers);
  const limit = await (deps.rateLimiter ?? defaultRateLimiter).check(ip, now);
  if (!limit.allowed) {
    return json(
      { error: "Слишком много заявок. Попробуйте позже.", code: "rate_limited" },
      429,
      { "Retry-After": String(limit.retryAfterSeconds) },
    );
  }

  const body = await readJsonBody(request);
  if (!body.ok) return readJsonErrorResponse(body.reason);

  let user: PublicUser | null;
  try {
    user = await (deps.getRequestUser ?? defaultGetRequestUser)();
  } catch (error) {
    console.error("Submission auth lookup failed:", error instanceof Error ? error.message : error);
    return json({ error: SUBMISSION_FAILED_MESSAGE }, 500);
  }

  let contactEmailMode: Awaited<ReturnType<typeof resolveSubmissionContactMode>>;
  try {
    contactEmailMode = await resolveSubmissionContactMode(
      user,
      deps.loadContactMode ?? defaultLoadContactMode,
    );
  } catch {
    return json({ error: CONTACT_MODE_FAILED_MESSAGE }, 503);
  }
  const parsed = parseServerForm(body.value, { contactEmailMode });
  if (!parsed.success) {
    return json(
      { error: "Проверьте правильность заполнения формы", errors: parsed.errors },
      400,
    );
  }

  const submitter: SubmissionSubmitter | null = user
    ? { id: user.id, username: user.username }
    : null;

  try {
    const createRepository =
      deps.createRepository ??
      (() => createSupabaseSubmissionRepository(createAdminClient()));
    const repository = createRepository();

    if (await repository.findByIpPort(parsed.data.ip, parsed.data.port)) {
      return duplicateResponse();
    }

    let slug = await chooseSlug(repository, parsed.data.name);
    const baseSlug = slugify(parsed.data.name);

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const result = await repository.insertPending(parsed.data, slug, submitter);
      if (result.outcome === "created") {
        return json({ ok: true }, 201);
      }
      if (result.outcome === "duplicate_ip_port") {
        return duplicateResponse();
      }
      slug = `${baseSlug}-${randomBytes(3).toString("hex")}`;
    }

    console.error("Submission failed: slug collision retries exhausted");
    return json({ error: SUBMISSION_FAILED_MESSAGE }, 500);
  } catch (error) {
    console.error("Submission failed:", error instanceof Error ? error.message : error);
    return json({ error: SUBMISSION_FAILED_MESSAGE }, 500);
  }
}
