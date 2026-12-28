import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRateLimiter } from "@/lib/rate-limit/limiter";
import {
  handleSubmission,
  type ServerSubmissionRepository,
  type SubmissionDeps,
} from "@/lib/submissions/submit";

const VALID_INPUT = {
  name: "  Тестовый сервер  ",
  ip: "  MC.Example.COM  ",
  port: "25565",
  edition: "java",
  description: "  Уютный сервер для игры с друзьями.  ",
  tags: ["Выживание", "PvP"],
  contactEmail: "  Owner@Example.COM  ",
  websiteUrl: "  https://example.com  ",
  discordUrl: "",
};

function submissionRequest(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request("http://localhost/api/submissions", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function fakeRepository(
  overrides: Partial<ServerSubmissionRepository> = {},
): ServerSubmissionRepository {
  return {
    findByIpPort: vi.fn().mockResolvedValue(false),
    slugExists: vi.fn().mockResolvedValue(false),
    insertPending: vi.fn().mockResolvedValue({ outcome: "created" }),
    ...overrides,
  };
}

function submissionDeps(overrides: Partial<SubmissionDeps> = {}): SubmissionDeps {
  return {
    createRepository: () => fakeRepository(),
    now: () => new Date("2026-12-28T12:00:00.000Z"),
    rateLimiter: createMemoryRateLimiter({ limit: 100, windowMs: 3_600_000 }),
    ...overrides,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("handleSubmission", () => {
  it("returns 400 for malformed JSON", async () => {
    const response = await handleSubmission(submissionRequest("{bad"), submissionDeps());
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Некорректный запрос" });
  });

  it("returns field-level Russian errors for invalid input without saving", async () => {
    const repo = fakeRepository();
    const response = await handleSubmission(
      submissionRequest({
        name: "A",
        ip: "http://mc.example.com",
        port: 70000,
        edition: "java",
        description: "short",
        tags: [],
        contactEmail: "not-an-email",
        websiteUrl: "ftp://example.com",
        discordUrl: "javascript:alert(1)",
      }),
      submissionDeps({ createRepository: () => repo }),
    );

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe("Проверьте правильность заполнения формы");
    expect(Object.keys(body.errors).sort()).toEqual(
      [
        "contactEmail",
        "description",
        "discordUrl",
        "ip",
        "name",
        "port",
        "tags",
        "websiteUrl",
      ].sort(),
    );
    expect(body.errors.name).toMatch(/Название/);
    expect(body.errors.ip).toMatch(/IP/);
    expect(body.errors.description).toMatch(/Описание/);
    expect(body.errors.tags).toMatch(/жанр/);
    expect(body.errors.contactEmail).toMatch(/email/i);
    expect(repo.findByIpPort).not.toHaveBeenCalled();
    expect(repo.insertPending).not.toHaveBeenCalled();
  });

  it("accepts port as text, trailing spaces and defaults the missing port per edition", async () => {
    const javaRepo = fakeRepository();
    const javaResponse = await handleSubmission(
      submissionRequest({ ...VALID_INPUT, port: "  " }),
      submissionDeps({ createRepository: () => javaRepo }),
    );
    expect(javaResponse.status).toBe(201);
    expect(javaRepo.insertPending).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Тестовый сервер",
        ip: "mc.example.com",
        port: 25565,
        description: "Уютный сервер для игры с друзьями.",
        contactEmail: "owner@example.com",
        websiteUrl: "https://example.com",
        discordUrl: undefined,
      }),
      "testovyy-server",
    );

    const bedrockRepo = fakeRepository();
    const bedrockResponse = await handleSubmission(
      submissionRequest({ ...VALID_INPUT, edition: "bedrock", port: "" }),
      submissionDeps({ createRepository: () => bedrockRepo }),
    );
    expect(bedrockResponse.status).toBe(201);
    expect(bedrockRepo.insertPending).toHaveBeenCalledWith(
      expect.objectContaining({ edition: "bedrock", port: 19132 }),
      expect.any(String),
    );
  });

  it("accepts a text port value and coerces it to a number", async () => {
    const repo = fakeRepository();
    const response = await handleSubmission(
      submissionRequest({ ...VALID_INPUT, port: " 25566 " }),
      submissionDeps({ createRepository: () => repo }),
    );
    expect(response.status).toBe(201);
    expect(repo.insertPending).toHaveBeenCalledWith(
      expect.objectContaining({ port: 25566 }),
      expect.any(String),
    );
  });

  it("returns 201 and saves a pending submission with a unique slug", async () => {
    const repo = fakeRepository({
      slugExists: vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false),
    });
    const response = await handleSubmission(
      submissionRequest(VALID_INPUT),
      submissionDeps({ createRepository: () => repo }),
    );

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ ok: true });
    expect(repo.slugExists).toHaveBeenNthCalledWith(1, "testovyy-server");
    expect(repo.slugExists).toHaveBeenNthCalledWith(2, "testovyy-server-2");
    expect(repo.insertPending).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Тестовый сервер",
        ip: "mc.example.com",
        edition: "java",
        tags: ["Выживание", "PvP"],
      }),
      "testovyy-server-2",
    );
  });

  it("retries with a random slug suffix when an insert races on slug uniqueness", async () => {
    const repo = fakeRepository({
      insertPending: vi
        .fn()
        .mockResolvedValueOnce({ outcome: "duplicate_slug" })
        .mockResolvedValueOnce({ outcome: "created" }),
    });
    const response = await handleSubmission(
      submissionRequest(VALID_INPUT),
      submissionDeps({ createRepository: () => repo }),
    );

    expect(response.status).toBe(201);
    expect(repo.insertPending).toHaveBeenCalledTimes(2);
    const secondSlug = (repo.insertPending as ReturnType<typeof vi.fn>).mock.calls[1][1];
    expect(secondSlug).toMatch(/^testovyy-server-[0-9a-f]+$/);
    expect(secondSlug).not.toBe("testovyy-server");
  });

  it("returns 409 when the IP and port already exist before insert", async () => {
    const repo = fakeRepository({ findByIpPort: vi.fn().mockResolvedValue(true) });
    const response = await handleSubmission(
      submissionRequest(VALID_INPUT),
      submissionDeps({ createRepository: () => repo }),
    );

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: "Сервер с таким IP и портом уже добавлен.",
      code: "duplicate_server",
    });
    expect(repo.findByIpPort).toHaveBeenCalledWith("mc.example.com", 25565);
    expect(repo.insertPending).not.toHaveBeenCalled();
  });

  it("returns 409 when a concurrent insert hits the IP and port unique constraint", async () => {
    const repo = fakeRepository({
      insertPending: vi.fn().mockResolvedValue({ outcome: "duplicate_ip_port" }),
    });
    const response = await handleSubmission(
      submissionRequest(VALID_INPUT),
      submissionDeps({ createRepository: () => repo }),
    );

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: "Сервер с таким IP и портом уже добавлен.",
      code: "duplicate_server",
    });
  });

  it("enforces max 3 submissions per IP per hour before reading the body", async () => {
    const repo = fakeRepository();
    const deps = submissionDeps({
      createRepository: () => repo,
      rateLimiter: createMemoryRateLimiter({ limit: 3, windowMs: 3_600_000 }),
    });
    const request = () =>
      submissionRequest(VALID_INPUT, { "x-forwarded-for": "203.0.113.50" });

    expect((await handleSubmission(request(), deps)).status).toBe(201);
    expect((await handleSubmission(request(), deps)).status).toBe(201);
    expect((await handleSubmission(request(), deps)).status).toBe(201);

    const blocked = await handleSubmission(submissionRequest("{bad", { "x-forwarded-for": "203.0.113.50" }), deps);
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBe("3600");
    expect(await blocked.json()).toEqual({
      error: "Слишком много заявок. Попробуйте позже.",
      code: "rate_limited",
    });
    expect(repo.insertPending).toHaveBeenCalledTimes(3);

    const otherIp = await handleSubmission(
      submissionRequest(VALID_INPUT, { "x-forwarded-for": "203.0.113.51" }),
      deps,
    );
    expect(otherIp.status).toBe(201);
  });

  it("counts invalid submissions toward the per-IP limit", async () => {
    const repo = fakeRepository();
    const deps = submissionDeps({
      createRepository: () => repo,
      rateLimiter: createMemoryRateLimiter({ limit: 3, windowMs: 3_600_000 }),
    });
    const request = () =>
      submissionRequest({ ...VALID_INPUT, name: "A" }, { "x-forwarded-for": "203.0.113.60" });

    for (let index = 0; index < 3; index += 1) {
      expect((await handleSubmission(request(), deps)).status).toBe(400);
    }
    expect((await handleSubmission(request(), deps)).status).toBe(429);
    expect(repo.findByIpPort).not.toHaveBeenCalled();
  });

  it("returns 500 without leaking database details", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const repo = fakeRepository({
      findByIpPort: vi.fn().mockRejectedValue(new Error("connection string leaked")),
    });
    const response = await handleSubmission(
      submissionRequest(VALID_INPUT),
      submissionDeps({ createRepository: () => repo }),
    );

    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body).toEqual({ error: "Не удалось отправить заявку. Попробуйте позже." });
    expect(JSON.stringify(body)).not.toContain("connection");
    expect(errorSpy).toHaveBeenCalled();
  });
});
