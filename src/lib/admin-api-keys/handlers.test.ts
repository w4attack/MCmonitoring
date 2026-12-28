import { afterEach, describe, expect, it, vi } from "vitest";
import type { AdminApiAuthResult } from "@/lib/auth/service";
import { handleCreateApiKey, handleRevokeApiKey } from "@/lib/admin-api-keys";
import type { AdminApiKeyRecord, AdminApiKeysRepository } from "@/lib/admin-api-keys";

const ID = "11111111-1111-4111-8111-111111111111";
const NOW = new Date("2026-12-28T12:00:00.000Z");
const ADMIN_AUTH: AdminApiAuthResult = {
  ok: true,
  email: "admin@example.com",
  userId: "user-1",
};

const KEY_RECORD: AdminApiKeyRecord = {
  id: ID,
  label: "Лаунчер",
  keyPrefix: "mcm_test",
  createdAt: "2026-12-28T11:00:00.000Z",
  revokedAt: null,
  totalRequests: 0,
  dailyUsage: [],
};

const GENERATED = {
  rawKey: "mcm_test_raw_secret_value",
  keyPrefix: "mcm_test",
  keyHash: "hash-1",
};

function fakeRepository(overrides: Partial<AdminApiKeysRepository> = {}): AdminApiKeysRepository {
  return {
    list: vi.fn(async () => []),
    create: vi.fn(async () => KEY_RECORD),
    revoke: vi.fn(async () => "ok" as const),
    ...overrides,
  };
}

function makeDeps(
  repo: AdminApiKeysRepository = fakeRepository(),
  authorize: () => Promise<AdminApiAuthResult> = vi.fn(async () => ADMIN_AUTH),
) {
  return {
    repo,
    deps: {
      authorize,
      createRepository: () => repo,
      generate: () => GENERATED,
      now: () => NOW,
    },
  };
}

function jsonRequest(body: unknown): Request {
  return new Request("http://localhost/api/admin/api-keys", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("admin API key authorization", () => {
  it("returns auth errors before parsing or touching the repository", async () => {
    const cases: Array<{ result: AdminApiAuthResult; status: number; message: string }> = [
      {
        result: { ok: false, status: 401, error: "Требуется вход администратора." },
        status: 401,
        message: "Требуется вход администратора.",
      },
      {
        result: { ok: false, status: 403, error: "Доступ запрещён." },
        status: 403,
        message: "Доступ запрещён.",
      },
      {
        result: { ok: false, status: 503, error: "Не удалось проверить доступ администратора." },
        status: 503,
        message: "Не удалось проверить доступ администратора.",
      },
    ];

    for (const testCase of cases) {
      const repo = fakeRepository();
      const createResponse = await handleCreateApiKey(jsonRequest("{bad"), {
        authorize: vi.fn(async () => testCase.result),
        createRepository: () => repo,
      });
      expect(createResponse.status).toBe(testCase.status);
      expect(await createResponse.json()).toEqual({ error: testCase.message });
      expect(repo.create).not.toHaveBeenCalled();

      const revokeResponse = await handleRevokeApiKey("not-a-uuid", {
        authorize: vi.fn(async () => testCase.result),
        createRepository: () => repo,
      });
      expect(revokeResponse.status).toBe(testCase.status);
      expect(await revokeResponse.json()).toEqual({ error: testCase.message });
      expect(repo.revoke).not.toHaveBeenCalled();
    }
  });
});

describe("handleCreateApiKey", () => {
  it("returns 400 for malformed JSON without generating or saving a key", async () => {
    const repo = fakeRepository();
    const generate = vi.fn(() => GENERATED);
    const { deps } = makeDeps(repo);
    const response = await handleCreateApiKey(jsonRequest("{bad"), { ...deps, generate });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Некорректный запрос" });
    expect(generate).not.toHaveBeenCalled();
    expect(repo.create).not.toHaveBeenCalled();
  });

  it("returns 400 with field errors for an invalid label", async () => {
    const repo = fakeRepository();
    const generate = vi.fn(() => GENERATED);
    const { deps } = makeDeps(repo);
    for (const body of [{}, { label: "   " }, { label: 5 }]) {
      const response = await handleCreateApiKey(jsonRequest(body), { ...deps, generate });
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        error: "Проверьте правильность заполнения формы",
        errors: { label: "Введите название ключа" },
      });
    }
    expect(generate).not.toHaveBeenCalled();
    expect(repo.create).not.toHaveBeenCalled();
  });

  it("creates a key with trimmed label, prefix and hash and returns the raw key once", async () => {
    const repo = fakeRepository();
    const generate = vi.fn(() => GENERATED);
    const { deps } = makeDeps(repo);
    const response = await handleCreateApiKey(jsonRequest({ label: "  Лаунчер  " }), {
      ...deps,
      generate,
    });
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      ok: true,
      key: KEY_RECORD,
      rawKey: GENERATED.rawKey,
    });
    expect(generate).toHaveBeenCalledTimes(1);
    expect(repo.create).toHaveBeenCalledWith({
      label: "Лаунчер",
      keyPrefix: GENERATED.keyPrefix,
      keyHash: GENERATED.keyHash,
    });
    expect(JSON.stringify(vi.mocked(repo.create).mock.calls)).not.toContain(GENERATED.rawKey);
  });

  it("returns generic 500 and logs when saving fails", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const repo = fakeRepository({
      create: vi.fn(async () => {
        throw new Error("db down");
      }),
    });
    const { deps } = makeDeps(repo);
    const response = await handleCreateApiKey(jsonRequest({ label: "Лаунчер" }), deps);
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Не удалось создать API-ключ. Попробуйте позже.",
    });
    expect(consoleError).toHaveBeenCalled();
  });
});

describe("handleRevokeApiKey", () => {
  it("returns 404 for a malformed id without querying the repository", async () => {
    const repo = fakeRepository();
    const { deps } = makeDeps(repo);
    const response = await handleRevokeApiKey("not-a-uuid", deps);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "API-ключ не найден." });
    expect(repo.revoke).not.toHaveBeenCalled();
  });

  it("revokes an active key using the current timestamp", async () => {
    const repo = fakeRepository();
    const { deps } = makeDeps(repo);
    const response = await handleRevokeApiKey(ID, deps);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, revokedAt: NOW.toISOString() });
    expect(repo.revoke).toHaveBeenCalledWith(ID, NOW.toISOString());
  });

  it("maps not_found to 404 and already_revoked to 409", async () => {
    const notFound = await handleRevokeApiKey(
      ID,
      makeDeps(fakeRepository({ revoke: vi.fn(async () => "not_found" as const) })).deps,
    );
    expect(notFound.status).toBe(404);
    expect(await notFound.json()).toEqual({ error: "API-ключ не найден." });

    const already = await handleRevokeApiKey(
      ID,
      makeDeps(fakeRepository({ revoke: vi.fn(async () => "already_revoked" as const) })).deps,
    );
    expect(already.status).toBe(409);
    expect(await already.json()).toEqual({
      error: "API-ключ уже отозван.",
      code: "already_revoked",
    });
  });

  it("returns generic 500 and logs when revoke fails", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const repo = fakeRepository({
      revoke: vi.fn(async () => {
        throw new Error("db down");
      }),
    });
    const response = await handleRevokeApiKey(ID, makeDeps(repo).deps);
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Не удалось отозвать API-ключ. Попробуйте позже.",
    });
    expect(consoleError).toHaveBeenCalled();
  });
});
