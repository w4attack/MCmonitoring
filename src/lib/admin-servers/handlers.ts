import type { AdminApiAuthResult } from "@/lib/auth/service";
import { createAdminClient } from "@/lib/supabase/admin";
import { createAdminServersRepository } from "./repository";
import type { AdminServersRepository } from "./types";
import {
  isServerId,
  parseAdminServerUpdateInput,
  parseFlagsInput,
  parseRejectReasonInput,
} from "./validation";

export type AdminAuthorizer = () => Promise<AdminApiAuthResult>;

export interface AdminHandlerDeps {
  authorize: AdminAuthorizer;
  createRepository?: () => AdminServersRepository;
}

function json(data: unknown, status: number): Response {
  return Response.json(data, { status });
}

function defaultRepository(): AdminServersRepository {
  return createAdminServersRepository(createAdminClient());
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

function notFoundResponse(): Response {
  return json({ error: "Сервер не найден." }, 404);
}

function invalidFormResponse(errors: Record<string, string>): Response {
  return json({ error: "Проверьте правильность заполнения формы", errors }, 400);
}

export async function handleUpdateServer(
  id: string,
  request: Request,
  deps: AdminHandlerDeps,
): Promise<Response> {
  const auth = await authorizeRequest(deps.authorize);
  if (!auth.authorized) return auth.response;
  if (!isServerId(id)) return notFoundResponse();

  const body = await readJson(request);
  if (!body.ok) return json({ error: "Некорректный запрос" }, 400);

  const parsed = parseAdminServerUpdateInput(body.value);
  if (!parsed.success) return invalidFormResponse(parsed.errors);

  try {
    const repository = (deps.createRepository ?? defaultRepository)();
    const outcome = await repository.update(id, parsed.data);
    if (outcome === "duplicate_ip_port") {
      return json(
        { error: "Сервер с таким IP и портом уже добавлен.", code: "duplicate_server" },
        409,
      );
    }
    if (outcome === "not_found") return notFoundResponse();
    return json({ ok: true }, 200);
  } catch (error) {
    console.error("Admin server update failed:", error instanceof Error ? error.message : error);
    return json({ error: "Не удалось сохранить изменения. Попробуйте позже." }, 500);
  }
}

export async function handleSetFlags(
  id: string,
  request: Request,
  deps: AdminHandlerDeps,
): Promise<Response> {
  const auth = await authorizeRequest(deps.authorize);
  if (!auth.authorized) return auth.response;
  if (!isServerId(id)) return notFoundResponse();

  const body = await readJson(request);
  if (!body.ok) return json({ error: "Некорректный запрос" }, 400);

  const parsed = parseFlagsInput(body.value);
  if (!parsed.success) return invalidFormResponse(parsed.errors);

  try {
    const repository = (deps.createRepository ?? defaultRepository)();
    const outcome = await repository.setFlags(id, parsed.data);
    if (outcome === "not_found") return notFoundResponse();
    return json({ ok: true, featured: parsed.data.featured, verified: parsed.data.verified }, 200);
  } catch (error) {
    console.error("Admin server flags update failed:", error instanceof Error ? error.message : error);
    return json({ error: "Не удалось сохранить флаги. Попробуйте позже." }, 500);
  }
}

export async function handleModerateServer(
  id: string,
  request: Request,
  deps: AdminHandlerDeps,
): Promise<Response> {
  const auth = await authorizeRequest(deps.authorize);
  if (!auth.authorized) return auth.response;
  if (!isServerId(id)) return notFoundResponse();

  const body = await readJson(request);
  if (!body.ok) return json({ error: "Некорректный запрос" }, 400);

  const record =
    body.value !== null && typeof body.value === "object" && !Array.isArray(body.value)
      ? (body.value as Record<string, unknown>)
      : null;
  const action = record?.action;
  if (action !== "approve" && action !== "reject") {
    return json({ error: "Неизвестное действие." }, 400);
  }

  let reason: string | null = null;
  if (action === "reject") {
    const parsedReason = parseRejectReasonInput(record);
    if (!parsedReason.success) return invalidFormResponse(parsedReason.errors);
    reason = parsedReason.data.reason;
  }

  try {
    const repository = (deps.createRepository ?? defaultRepository)();
    const status = await repository.getStatus(id);
    if (status === null) return notFoundResponse();
    if (action === "reject" && status === "rejected") {
      return json({ error: "Сервер уже отклонён.", code: "already_rejected" }, 409);
    }

    const outcome =
      action === "approve"
        ? await repository.approve(id)
        : await repository.reject(id, reason as string);
    if (outcome === "not_found") return notFoundResponse();
    return json({ ok: true, status: action === "approve" ? "approved" : "rejected" }, 200);
  } catch (error) {
    console.error("Admin moderation failed:", error instanceof Error ? error.message : error);
    return json({ error: "Не удалось выполнить действие. Попробуйте позже." }, 500);
  }
}

export async function handleDeleteServer(id: string, deps: AdminHandlerDeps): Promise<Response> {
  const auth = await authorizeRequest(deps.authorize);
  if (!auth.authorized) return auth.response;
  if (!isServerId(id)) return notFoundResponse();

  try {
    const repository = (deps.createRepository ?? defaultRepository)();
    const outcome = await repository.remove(id);
    if (outcome === "not_found") return notFoundResponse();
    return json({ ok: true }, 200);
  } catch (error) {
    console.error("Admin server delete failed:", error instanceof Error ? error.message : error);
    return json({ error: "Не удалось удалить сервер. Попробуйте позже." }, 500);
  }
}
