import type { AdminApiAuthResult } from "@/lib/auth/service";
import { generateApiKey, type GeneratedApiKey } from "@/lib/api-keys";
import { createAdminClient } from "@/lib/supabase/admin";
import { createAdminApiKeysRepository } from "./repository";
import type { AdminApiKeysRepository } from "./types";
import { isApiKeyId, parseCreateApiKeyInput } from "./validation";

export type AdminAuthorizer = () => Promise<AdminApiAuthResult>;

export interface AdminApiKeysHandlerDeps {
  authorize: AdminAuthorizer;
  createRepository?: () => AdminApiKeysRepository;
  generate?: () => GeneratedApiKey;
  now?: () => Date;
}

function json(data: unknown, status: number): Response {
  return Response.json(data, { status });
}

function defaultRepository(): AdminApiKeysRepository {
  return createAdminApiKeysRepository(createAdminClient());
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

export async function handleCreateApiKey(
  request: Request,
  deps: AdminApiKeysHandlerDeps,
): Promise<Response> {
  const auth = await authorizeRequest(deps.authorize);
  if (!auth.authorized) return auth.response;

  const body = await readJson(request);
  if (!body.ok) return json({ error: "Некорректный запрос" }, 400);

  const parsed = parseCreateApiKeyInput(body.value);
  if (!parsed.success) {
    return json({ error: "Проверьте правильность заполнения формы", errors: parsed.errors }, 400);
  }

  try {
    const generated = (deps.generate ?? generateApiKey)();
    const repository = (deps.createRepository ?? defaultRepository)();
    const key = await repository.create({
      label: parsed.data.label,
      keyPrefix: generated.keyPrefix,
      keyHash: generated.keyHash,
    });
    return json({ ok: true, key, rawKey: generated.rawKey }, 201);
  } catch (error) {
    console.error(
      "Admin API key create failed:",
      error instanceof Error ? error.message : error,
    );
    return json({ error: "Не удалось создать API-ключ. Попробуйте позже." }, 500);
  }
}

export async function handleRevokeApiKey(
  id: string,
  deps: AdminApiKeysHandlerDeps,
): Promise<Response> {
  const auth = await authorizeRequest(deps.authorize);
  if (!auth.authorized) return auth.response;
  if (!isApiKeyId(id)) return json({ error: "API-ключ не найден." }, 404);

  try {
    const now = (deps.now ?? (() => new Date()))();
    const revokedAt = now.toISOString();
    const repository = (deps.createRepository ?? defaultRepository)();
    const outcome = await repository.revoke(id, revokedAt);
    if (outcome === "not_found") return json({ error: "API-ключ не найден." }, 404);
    if (outcome === "already_revoked") {
      return json({ error: "API-ключ уже отозван.", code: "already_revoked" }, 409);
    }
    return json({ ok: true, revokedAt }, 200);
  } catch (error) {
    console.error(
      "Admin API key revoke failed:",
      error instanceof Error ? error.message : error,
    );
    return json({ error: "Не удалось отозвать API-ключ. Попробуйте позже." }, 500);
  }
}
