import { afterEach, describe, expect, it, vi } from "vitest";
import type { AdminApiAuthResult } from "@/lib/auth/service";
import { handleUpdateDisplaySettings, handleUpdateSubmissionContactSetting } from "@/lib/settings";
import type { DisplayMetrics } from "@/lib/settings";

const ADMIN_AUTH: AdminApiAuthResult = {
  ok: true,
  email: "admin@example.com",
  userId: "user-1",
};

const VALID: DisplayMetrics = {
  uptime: false,
  avgPlayers: true,
  peakPlayers: false,
  playersCount: true,
  lastCheck: false,
};

function jsonRequest(body: unknown): Request {
  return new Request("http://localhost/api/admin/settings", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("handleUpdateDisplaySettings", () => {
  it("returns auth errors before parsing the body or saving", async () => {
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
      const save = vi.fn(async () => undefined);
      const response = await handleUpdateDisplaySettings(jsonRequest("{bad"), {
        authorize: vi.fn(async () => testCase.result),
        save,
      });
      expect(response.status).toBe(testCase.status);
      expect(await response.json()).toEqual({ error: testCase.message });
      expect(save).not.toHaveBeenCalled();
    }
  });

  it("returns 400 for malformed JSON without saving", async () => {
    const save = vi.fn(async () => undefined);
    const response = await handleUpdateDisplaySettings(jsonRequest("{bad"), {
      authorize: vi.fn(async () => ADMIN_AUTH),
      save,
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Некорректный запрос" });
    expect(save).not.toHaveBeenCalled();
  });

  it("returns field errors for invalid input without saving", async () => {
    const save = vi.fn(async () => undefined);
    const response = await handleUpdateDisplaySettings(
      jsonRequest({ ...VALID, uptime: "no", lastCheck: undefined }),
      { authorize: vi.fn(async () => ADMIN_AUTH), save },
    );
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe("Проверьте правильность заполнения формы");
    expect(body.errors.uptime).toBe("Некорректное значение настройки «Аптайм»");
    expect(body.errors.lastCheck).toBe("Некорректное значение настройки «Последняя проверка»");
    expect(save).not.toHaveBeenCalled();
  });

  it("saves valid toggles and returns the normalized settings", async () => {
    const save = vi.fn(async () => undefined);
    const response = await handleUpdateDisplaySettings(jsonRequest(VALID), {
      authorize: vi.fn(async () => ADMIN_AUTH),
      save,
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, metrics: VALID });
    expect(save).toHaveBeenCalledWith(VALID);
  });

  it("returns 500 without leaking errors when saving fails", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const save = vi.fn(async () => {
      throw new Error("db down");
    });
    const response = await handleUpdateDisplaySettings(jsonRequest(VALID), {
      authorize: vi.fn(async () => ADMIN_AUTH),
      save,
    });
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Не удалось сохранить настройки. Попробуйте позже.",
    });
    expect(consoleError).toHaveBeenCalled();
  });
});

describe("handleUpdateSubmissionContactSetting", () => {
  it("returns auth errors before parsing the body or saving", async () => {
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
      const save = vi.fn(async () => undefined);
      const response = await handleUpdateSubmissionContactSetting(jsonRequest("{bad"), {
        authorize: vi.fn(async () => testCase.result),
        save,
      });
      expect(response.status).toBe(testCase.status);
      expect(await response.json()).toEqual({ error: testCase.message });
      expect(save).not.toHaveBeenCalled();
    }
  });

  it("returns 400 for malformed JSON without saving", async () => {
    const save = vi.fn(async () => undefined);
    const response = await handleUpdateSubmissionContactSetting(jsonRequest("{bad"), {
      authorize: vi.fn(async () => ADMIN_AUTH),
      save,
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Некорректный запрос" });
    expect(save).not.toHaveBeenCalled();
  });

  it("returns 400 for invalid mode without saving", async () => {
    const save = vi.fn(async () => undefined);
    const response = await handleUpdateSubmissionContactSetting(jsonRequest({ mode: "public" }), {
      authorize: vi.fn(async () => ADMIN_AUTH),
      save,
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Некорректное значение настройки «Почта в заявках»",
    });
    expect(save).not.toHaveBeenCalled();
  });

  it("saves a valid mode and returns it", async () => {
    const save = vi.fn(async () => undefined);
    const response = await handleUpdateSubmissionContactSetting(jsonRequest({ mode: "required" }), {
      authorize: vi.fn(async () => ADMIN_AUTH),
      save,
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, mode: "required" });
    expect(save).toHaveBeenCalledWith("required");
  });

  it("returns 500 without leaking errors when saving fails", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const save = vi.fn(async () => {
      throw new Error("db down");
    });
    const response = await handleUpdateSubmissionContactSetting(jsonRequest({ mode: "hidden" }), {
      authorize: vi.fn(async () => ADMIN_AUTH),
      save,
    });
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Не удалось сохранить настройки. Попробуйте позже.",
    });
    expect(consoleError).toHaveBeenCalled();
  });
});
