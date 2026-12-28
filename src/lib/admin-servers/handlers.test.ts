import { afterEach, describe, expect, it, vi } from "vitest";
import type { AdminApiAuthResult } from "@/lib/auth/service";
import {
  handleDeleteServer,
  handleModerateServer,
  handleSetFlags,
  handleUpdateServer,
} from "@/lib/admin-servers/handlers";
import type {
  AdminServerDeleteOutcome,
  AdminServerMutationOutcome,
  AdminServersRepository,
  AdminServerStatus,
  AdminServerUpdateOutcome,
} from "@/lib/admin-servers/types";

const ID = "11111111-1111-4111-8111-111111111111";
const ADMIN_AUTH: AdminApiAuthResult = {
  ok: true,
  email: "admin@example.com",
  userId: "user-1",
};

const VALID_UPDATE = {
  name: "  Тестовый сервер  ",
  ip: "  MC.Example.COM  ",
  port: "25565",
  edition: "java",
  description: "  Уютный сервер для игры с друзьями.  ",
  tags: ["Выживание", "PvP"],
  contactEmail: "  Owner@Example.COM  ",
  websiteUrl: "",
  discordUrl: "",
  featured: true,
  verified: true,
};

function fakeRepository(overrides: Partial<AdminServersRepository> = {}): AdminServersRepository {
  return {
    list: vi.fn(async () => ({ items: [], total: 0 })),
    getCounts: vi.fn(async () => ({ all: 0, pending: 0, approved: 0, rejected: 0 })),
    getById: vi.fn(async () => null),
    getStatus: vi.fn(async (): Promise<AdminServerStatus | null> => "pending"),
    update: vi.fn(async (): Promise<AdminServerUpdateOutcome> => "updated"),
    setFlags: vi.fn(async (): Promise<AdminServerMutationOutcome> => "updated"),
    approve: vi.fn(async (): Promise<AdminServerMutationOutcome> => "updated"),
    reject: vi.fn(async (): Promise<AdminServerMutationOutcome> => "updated"),
    remove: vi.fn(async (): Promise<AdminServerDeleteOutcome> => "deleted"),
    ...overrides,
  };
}

function makeDeps(
  repo: AdminServersRepository = fakeRepository(),
  authorize: () => Promise<AdminApiAuthResult> = vi.fn(async () => ADMIN_AUTH),
) {
  return { repo, deps: { authorize, createRepository: () => repo } };
}

function jsonRequest(body: unknown, method = "PATCH"): Request {
  return new Request("http://localhost/api/admin/servers/" + ID, {
    method,
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("admin API authorization", () => {
  it("returns auth errors before touching the repository", async () => {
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
        result: { ok: false, status: 503, error: "Не удалось проверить сессию администратора." },
        status: 503,
        message: "Не удалось проверить сессию администратора.",
      },
    ];

    for (const testCase of cases) {
      const repo = fakeRepository();
      const { deps } = makeDeps(repo, vi.fn(async () => testCase.result));
      const response = await handleUpdateServer(ID, jsonRequest(VALID_UPDATE), deps);
      expect(response.status).toBe(testCase.status);
      expect(await response.json()).toEqual({ error: testCase.message });
      expect(repo.update).not.toHaveBeenCalled();
    }
  });
});

describe("handleUpdateServer", () => {
  it("returns 404 for a malformed server id without querying the repository", async () => {
    const repo = fakeRepository();
    const { deps } = makeDeps(repo);
    const response = await handleUpdateServer("not-a-uuid", jsonRequest(VALID_UPDATE), deps);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Сервер не найден." });
    expect(repo.update).not.toHaveBeenCalled();
  });

  it("returns 400 for malformed JSON", async () => {
    const { deps } = makeDeps();
    const response = await handleUpdateServer(ID, jsonRequest("{bad"), deps);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Некорректный запрос" });
  });

  it("returns field errors for invalid input without saving", async () => {
    const repo = fakeRepository();
    const { deps } = makeDeps(repo);
    const response = await handleUpdateServer(
      ID,
      jsonRequest({ ...VALID_UPDATE, name: "A", ip: "http://bad" }),
      deps,
    );
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe("Проверьте правильность заполнения формы");
    expect(body.errors.name).toBeTruthy();
    expect(body.errors.ip).toBeTruthy();
    expect(repo.update).not.toHaveBeenCalled();
  });

  it("updates a server with normalized fields and flags", async () => {
    const repo = fakeRepository();
    const { deps } = makeDeps(repo);
    const response = await handleUpdateServer(ID, jsonRequest(VALID_UPDATE), deps);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(repo.update).toHaveBeenCalledWith(ID, {
      data: expect.objectContaining({
        name: "Тестовый сервер",
        ip: "mc.example.com",
        port: 25565,
        edition: "java",
        description: "Уютный сервер для игры с друзьями.",
        tags: ["Выживание", "PvP"],
        contactEmail: "owner@example.com",
      }),
      featured: true,
      verified: true,
    });
  });

  it("maps duplicate IP/port and missing server outcomes", async () => {
    const duplicate = makeDeps(
      fakeRepository({
        update: vi.fn(async (): Promise<AdminServerUpdateOutcome> => "duplicate_ip_port"),
      }),
    );
    const duplicateResponse = await handleUpdateServer(
      ID,
      jsonRequest(VALID_UPDATE),
      duplicate.deps,
    );
    expect(duplicateResponse.status).toBe(409);
    expect(await duplicateResponse.json()).toEqual({
      error: "Сервер с таким IP и портом уже добавлен.",
      code: "duplicate_server",
    });

    const missing = makeDeps(
      fakeRepository({
        update: vi.fn(async (): Promise<AdminServerUpdateOutcome> => "not_found"),
      }),
    );
    const missingResponse = await handleUpdateServer(ID, jsonRequest(VALID_UPDATE), missing.deps);
    expect(missingResponse.status).toBe(404);
    expect(await missingResponse.json()).toEqual({ error: "Сервер не найден." });
  });

  it("returns a generic 500 without leaking database details", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const repo = fakeRepository({
      update: vi.fn(async () => {
        throw new Error("postgres connection string leaked");
      }),
    });
    const { deps } = makeDeps(repo);
    const response = await handleUpdateServer(ID, jsonRequest(VALID_UPDATE), deps);

    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body).toEqual({ error: "Не удалось сохранить изменения. Попробуйте позже." });
    expect(JSON.stringify(body)).not.toContain("connection");
    expect(errorSpy).toHaveBeenCalled();
  });
});

describe("handleModerateServer", () => {
  it("approves a server", async () => {
    const repo = fakeRepository();
    const { deps } = makeDeps(repo);
    const response = await handleModerateServer(ID, jsonRequest({ action: "approve" }), deps);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, status: "approved" });
    expect(repo.getStatus).toHaveBeenCalledWith(ID);
    expect(repo.approve).toHaveBeenCalledWith(ID);
    expect(repo.reject).not.toHaveBeenCalled();
  });

  it("returns 404 when approving a missing server", async () => {
    const repo = fakeRepository({ getStatus: vi.fn(async () => null) });
    const { deps } = makeDeps(repo);
    const response = await handleModerateServer(ID, jsonRequest({ action: "approve" }), deps);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Сервер не найден." });
    expect(repo.approve).not.toHaveBeenCalled();
  });

  it("rejects a server with a trimmed reason", async () => {
    const repo = fakeRepository();
    const { deps } = makeDeps(repo);
    const response = await handleModerateServer(
      ID,
      jsonRequest({ action: "reject", reason: "  Нарушение правил  " }),
      deps,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, status: "rejected" });
    expect(repo.reject).toHaveBeenCalledWith(ID, "Нарушение правил");
  });

  it("requires a non-empty reject reason before loading the server", async () => {
    const repo = fakeRepository();
    const { deps } = makeDeps(repo);
    const response = await handleModerateServer(
      ID,
      jsonRequest({ action: "reject", reason: "   " }),
      deps,
    );
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.errors.reason).toMatch(/причин/i);
    expect(repo.getStatus).not.toHaveBeenCalled();
    expect(repo.reject).not.toHaveBeenCalled();
  });

  it("returns 409 when rejecting an already rejected server", async () => {
    const repo = fakeRepository({
      getStatus: vi.fn(async (): Promise<AdminServerStatus | null> => "rejected"),
    });
    const { deps } = makeDeps(repo);
    const response = await handleModerateServer(
      ID,
      jsonRequest({ action: "reject", reason: "Дубликат" }),
      deps,
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: "Сервер уже отклонён.",
      code: "already_rejected",
    });
    expect(repo.reject).not.toHaveBeenCalled();
  });

  it("returns 404 when rejecting a missing server", async () => {
    const repo = fakeRepository({ getStatus: vi.fn(async () => null) });
    const { deps } = makeDeps(repo);
    const response = await handleModerateServer(
      ID,
      jsonRequest({ action: "reject", reason: "Дубликат" }),
      deps,
    );
    expect(response.status).toBe(404);
    expect(repo.reject).not.toHaveBeenCalled();
  });

  it("rejects unknown actions and malformed bodies", async () => {
    const { deps } = makeDeps();
    const unknown = await handleModerateServer(ID, jsonRequest({ action: "delete" }), deps);
    expect(unknown.status).toBe(400);
    expect(await unknown.json()).toEqual({ error: "Неизвестное действие." });

    const malformed = await handleModerateServer(ID, jsonRequest("{bad"), deps);
    expect(malformed.status).toBe(400);
    expect(await malformed.json()).toEqual({ error: "Некорректный запрос" });
  });
});

describe("handleSetFlags", () => {
  it("updates both moderation flags", async () => {
    const repo = fakeRepository();
    const { deps } = makeDeps(repo);
    const response = await handleSetFlags(
      ID,
      jsonRequest({ featured: true, verified: false }),
      deps,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, featured: true, verified: false });
    expect(repo.setFlags).toHaveBeenCalledWith(ID, { featured: true, verified: false });
  });

  it("returns validation errors and not found outcomes", async () => {
    const repo = fakeRepository();
    const invalid = await handleSetFlags(
      ID,
      jsonRequest({ featured: true, verified: "yes" }),
      makeDeps(repo).deps,
    );
    expect(invalid.status).toBe(400);
    expect((await invalid.json()).errors.verified).toBeTruthy();
    expect(repo.setFlags).not.toHaveBeenCalled();

    const missingRepo = fakeRepository({
      setFlags: vi.fn(async (): Promise<AdminServerMutationOutcome> => "not_found"),
    });
    const missing = await handleSetFlags(
      ID,
      jsonRequest({ featured: true, verified: false }),
      makeDeps(missingRepo).deps,
    );
    expect(missing.status).toBe(404);
  });
});

describe("handleDeleteServer", () => {
  it("deletes a server", async () => {
    const repo = fakeRepository();
    const { deps } = makeDeps(repo);
    const response = await handleDeleteServer(ID, deps);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(repo.remove).toHaveBeenCalledWith(ID);
  });

  it("returns 404 for a missing server", async () => {
    const repo = fakeRepository({
      remove: vi.fn(async (): Promise<AdminServerDeleteOutcome> => "not_found"),
    });
    const { deps } = makeDeps(repo);
    const response = await handleDeleteServer(ID, deps);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Сервер не найден." });
  });

  it("checks authorization and handles repository failures", async () => {
    const denied = await handleDeleteServer(
      ID,
      makeDeps(
        fakeRepository(),
        vi.fn(
          async (): Promise<AdminApiAuthResult> => ({
            ok: false,
            status: 401,
            error: "Требуется вход администратора.",
          }),
        ),
      ).deps,
    );
    expect(denied.status).toBe(401);

    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const failingRepo = fakeRepository({
      remove: vi.fn(async () => {
        throw new Error("db down");
      }),
    });
    const failed = await handleDeleteServer(ID, makeDeps(failingRepo).deps);
    expect(failed.status).toBe(500);
    expect(await failed.json()).toEqual({
      error: "Не удалось удалить сервер. Попробуйте позже.",
    });
    expect(errorSpy).toHaveBeenCalled();
  });
});
