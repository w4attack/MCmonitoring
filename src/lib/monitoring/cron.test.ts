import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleCronCheck } from "@/lib/monitoring/cron";
import type { MonitoringRepository, RunChecksSummary } from "@/lib/monitoring/runner";
import { maxDuration, POST as cronRoutePost } from "@/app/api/cron/check/route";

const ORIGINAL_SECRET = process.env.CRON_SECRET;

const fakeRepository = {} as MonitoringRepository;

const summary: RunChecksSummary = {
  serversTotal: 3,
  checksSaved: 3,
  onlineCount: 2,
  offlineCount: 1,
  errors: 0,
  deletedOldChecks: 0,
  durationMs: 12,
};

function requestWithAuth(value?: string): Request {
  const headers = new Headers();
  if (value !== undefined) headers.set("authorization", value);
  return new Request("http://localhost/api/cron/check", { method: "POST", headers });
}

beforeEach(() => {
  process.env.CRON_SECRET = "test-secret";
});

afterEach(() => {
  if (ORIGINAL_SECRET === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = ORIGINAL_SECRET;
  vi.restoreAllMocks();
});

describe("handleCronCheck auth", () => {
  it("returns 401 when authorization header is missing", async () => {
    const run = vi.fn();
    const response = await handleCronCheck(requestWithAuth(), { run });
    expect(response.status).toBe(401);
    expect(run).not.toHaveBeenCalled();
  });

  it("returns 401 for a wrong secret", async () => {
    const run = vi.fn();
    const response = await handleCronCheck(requestWithAuth("Bearer wrong"), { run });
    expect(response.status).toBe(401);
    expect(run).not.toHaveBeenCalled();
  });

  it("returns 500 when CRON_SECRET is not configured", async () => {
    delete process.env.CRON_SECRET;
    const response = await handleCronCheck(requestWithAuth("Bearer test-secret"), {
      run: vi.fn(),
    });
    expect(response.status).toBe(500);
  });
});

describe("cron route configuration", () => {
  it("allows the monitoring run to use Vercel's 60-second function limit", () => {
    expect(maxDuration).toBe(60);
  });
});

describe("handleCronCheck execution", () => {
  it("runs the checks with injected repository and returns summary", async () => {
    const run = vi.fn().mockResolvedValue(summary);
    const createRepository = vi.fn().mockReturnValue(fakeRepository);
    const response = await handleCronCheck(requestWithAuth("Bearer test-secret"), {
      run,
      createRepository,
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(summary);
    expect(createRepository).toHaveBeenCalledTimes(1);
    expect(run).toHaveBeenCalledTimes(1);
    expect(run.mock.calls[0][0].repository).toBe(fakeRepository);
  });

  it("returns 500 and does not leak details when runner throws", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const run = vi.fn().mockRejectedValue(new Error("db password leaked"));
    const response = await handleCronCheck(requestWithAuth("Bearer test-secret"), {
      run,
      createRepository: () => fakeRepository,
    });
    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body).toEqual({ error: "Check run failed" });
    expect(errorSpy).toHaveBeenCalled();
  });
});

describe("route POST wiring", () => {
  it("rejects unauthorized requests through the route handler", async () => {
    const response = await cronRoutePost(requestWithAuth("Bearer wrong"));
    expect(response.status).toBe(401);
  });
});
