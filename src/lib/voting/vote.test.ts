import { afterEach, describe, expect, it, vi } from "vitest";
import { getUtcDay } from "@/lib/utc";
import { createMemoryRateLimiter } from "@/lib/rate-limit/limiter";
import {
  getClientIp,
  handleVote,
  hashVoterIp,
  parseVoteInput,
  type VoteDeps,
  type VoteRepository,
} from "@/lib/voting";

const SERVER_ID = "11111111-1111-4111-8111-111111111111";

function voteRequest(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request("http://localhost/api/votes", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function fakeRepository(overrides: Partial<VoteRepository> = {}): VoteRepository {
  return {
    isApprovedServer: vi.fn().mockResolvedValue(true),
    recordVote: vi.fn().mockResolvedValue({ duplicate: false }),
    countVotesToday: vi.fn().mockResolvedValue(3),
    ...overrides,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("getUtcDay", () => {
  it("uses UTC day boundaries", () => {
    expect(getUtcDay(new Date("2026-12-28T23:59:59.999Z"))).toBe("2026-12-28");
    expect(getUtcDay(new Date("2026-12-29T00:00:00.000Z"))).toBe("2026-12-29");
  });
});

describe("hashVoterIp", () => {
  it("is deterministic hex and does not contain the raw IP", () => {
    const hash = hashVoterIp("203.0.113.7", "2026-12-28", "secret");
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).toBe(hashVoterIp("203.0.113.7", "2026-12-28", "secret"));
    expect(hash).not.toContain("203.0.113.7");
  });

  it("changes with day, IP or secret", () => {
    const base = hashVoterIp("203.0.113.7", "2026-12-28", "secret");
    expect(hashVoterIp("203.0.113.7", "2026-12-29", "secret")).not.toBe(base);
    expect(hashVoterIp("203.0.113.8", "2026-12-28", "secret")).not.toBe(base);
    expect(hashVoterIp("203.0.113.7", "2026-12-28", "other")).not.toBe(base);
  });

  it("normalizes IP casing and surrounding whitespace", () => {
    expect(hashVoterIp(" 2001:DB8::1 ", " 2026-12-28 ", "secret")).toBe(
      hashVoterIp("2001:db8::1", "2026-12-28", "secret"),
    );
  });
});

describe("getClientIp", () => {
  it("uses the first forwarded IP", () => {
    const headers = new Headers({ "x-forwarded-for": " 198.51.100.1, 10.0.0.1 " });
    expect(getClientIp(headers)).toBe("198.51.100.1");
  });

  it("falls back to x-real-ip and then unknown", () => {
    expect(getClientIp(new Headers({ "x-real-ip": "198.51.100.2" }))).toBe("198.51.100.2");
    expect(getClientIp(new Headers())).toBe("unknown");
  });
});

describe("parseVoteInput", () => {
  it("accepts an object with a UUID serverId", () => {
    expect(parseVoteInput({ serverId: SERVER_ID })).toEqual({ success: true, serverId: SERVER_ID });
  });

  it("rejects invalid or missing serverId", () => {
    expect(parseVoteInput({ serverId: "abc" }).success).toBe(false);
    expect(parseVoteInput({}).success).toBe(false);
    expect(parseVoteInput(null).success).toBe(false);
    expect(parseVoteInput("text").success).toBe(false);
  });
});

describe("handleVote", () => {
  const secret = "test-vote-secret";
  const now = new Date("2026-12-28T12:00:00.000Z");

  function voteDeps(overrides: Partial<VoteDeps> = {}): VoteDeps {
    return {
      getSecret: () => secret,
      createRepository: () => fakeRepository(),
      now: () => now,
      rateLimiter: createMemoryRateLimiter({ limit: 100, windowMs: 60_000 }),
      ...overrides,
    };
  }

  it("returns 400 for malformed JSON", async () => {
    const response = await handleVote(voteRequest("{bad"), voteDeps());
    expect(response.status).toBe(400);
  });

  it("returns 400 for invalid serverId without touching the repository", async () => {
    const createRepository = vi.fn();
    const response = await handleVote(
      voteRequest({ serverId: "bad" }),
      voteDeps({ createRepository }),
    );
    expect(response.status).toBe(400);
    expect(createRepository).not.toHaveBeenCalled();
  });

  it("returns 500 when the voting secret is not configured", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await handleVote(
      voteRequest({ serverId: SERVER_ID }),
      voteDeps({ getSecret: () => undefined }),
    );
    expect(response.status).toBe(500);
    expect(errorSpy).toHaveBeenCalled();
  });

  it("returns 404 for a missing or non-approved server", async () => {
    const repo = fakeRepository({ isApprovedServer: vi.fn().mockResolvedValue(false) });
    const response = await handleVote(
      voteRequest({ serverId: SERVER_ID }),
      voteDeps({ createRepository: () => repo }),
    );
    expect(response.status).toBe(404);
    expect(repo.recordVote).not.toHaveBeenCalled();
  });

  it("stores a hashed vote for the UTC day and returns today's count", async () => {
    const repo = fakeRepository();
    const response = await handleVote(
      voteRequest({ serverId: SERVER_ID }, { "x-forwarded-for": "203.0.113.7, 10.0.0.1" }),
      voteDeps({ createRepository: () => repo }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, votesToday: 3 });
    const expectedHash = hashVoterIp("203.0.113.7", "2026-12-28", secret);
    expect(repo.recordVote).toHaveBeenCalledWith({
      serverId: SERVER_ID,
      voterHash: expectedHash,
      day: "2026-12-28",
    });
    const args = (repo.recordVote as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(JSON.stringify(args)).not.toContain("203.0.113.7");
    expect(repo.countVotesToday).toHaveBeenCalledWith(SERVER_ID, "2026-12-28");
  });

  it("returns 409 with a clear message for a duplicate same-day vote", async () => {
    const repo = fakeRepository({
      recordVote: vi.fn().mockResolvedValue({ duplicate: true }),
    });
    const response = await handleVote(
      voteRequest({ serverId: SERVER_ID }),
      voteDeps({ createRepository: () => repo }),
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: "Вы уже голосовали за этот сервер сегодня.",
      code: "already_voted",
    });
    expect(repo.countVotesToday).not.toHaveBeenCalled();
  });

  it("returns 500 without leaking details when the repository fails", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const repo = fakeRepository({
      recordVote: vi.fn().mockRejectedValue(new Error("database password leaked")),
    });
    const response = await handleVote(
      voteRequest({ serverId: SERVER_ID }),
      voteDeps({ createRepository: () => repo }),
    );
    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body).toEqual({ error: "Не удалось сохранить голос. Попробуйте позже." });
    expect(JSON.stringify(body)).not.toContain("password");
    expect(errorSpy).toHaveBeenCalled();
  });

  it("returns 429 with Retry-After once an IP exceeds the rate limit", async () => {
    const repo = fakeRepository();
    const responseDeps = voteDeps({
      createRepository: () => repo,
      rateLimiter: createMemoryRateLimiter({ limit: 1, windowMs: 60_000 }),
    });

    const first = await handleVote(voteRequest({ serverId: SERVER_ID }), responseDeps);
    expect(first.status).toBe(200);
    expect(first.headers.get("Retry-After")).toBeNull();

    const second = await handleVote(voteRequest({ serverId: SERVER_ID }), responseDeps);
    expect(second.status).toBe(429);
    expect(second.headers.get("Retry-After")).toBe("60");
    expect(await second.json()).toEqual({
      error: "Слишком много запросов. Попробуйте немного позже.",
      code: "rate_limited",
    });
    expect(repo.isApprovedServer).toHaveBeenCalledTimes(1);
  });

  it("counts invalid requests against the rate limit before parsing the body", async () => {
    const repo = fakeRepository();
    const responseDeps = voteDeps({
      createRepository: () => repo,
      rateLimiter: createMemoryRateLimiter({ limit: 1, windowMs: 60_000 }),
    });

    expect((await handleVote(voteRequest("{bad"), responseDeps)).status).toBe(400);
    expect((await handleVote(voteRequest({ serverId: SERVER_ID }), responseDeps)).status).toBe(429);
    expect(repo.isApprovedServer).not.toHaveBeenCalled();
  });

  it("applies separate rate limits per client IP", async () => {
    const responseDeps = voteDeps({
      rateLimiter: createMemoryRateLimiter({ limit: 1, windowMs: 60_000 }),
    });
    const fromFirstIp = () =>
      voteRequest({ serverId: SERVER_ID }, { "x-forwarded-for": "203.0.113.7" });
    const fromSecondIp = () =>
      voteRequest({ serverId: SERVER_ID }, { "x-forwarded-for": "203.0.113.8" });

    expect((await handleVote(fromFirstIp(), responseDeps)).status).toBe(200);
    expect((await handleVote(fromFirstIp(), responseDeps)).status).toBe(429);
    expect((await handleVote(fromSecondIp(), responseDeps)).status).toBe(200);
  });

  it("handles concurrent duplicate votes with one success and one 409", async () => {
    const inserted = new Set<string>();
    const recordVote = vi.fn(
      async (vote: Parameters<VoteRepository["recordVote"]>[0]) => {
        await new Promise((resolve) => setTimeout(resolve, 0));
        const key = `${vote.serverId}|${vote.voterHash}|${vote.day}`;
        if (inserted.has(key)) return { duplicate: true };
        inserted.add(key);
        return { duplicate: false };
      },
    );
    const countVotesToday = vi.fn().mockResolvedValue(1);
    const repo = fakeRepository({ recordVote, countVotesToday });
    const responseDeps = voteDeps({
      createRepository: () => repo,
      rateLimiter: createMemoryRateLimiter({ limit: 10, windowMs: 60_000 }),
    });
    const request = () =>
      voteRequest({ serverId: SERVER_ID }, { "x-forwarded-for": "203.0.113.9" });

    const responses = await Promise.all([
      handleVote(request(), responseDeps),
      handleVote(request(), responseDeps),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    expect(recordVote).toHaveBeenCalledTimes(2);
    expect(countVotesToday).toHaveBeenCalledTimes(1);
  });
});
