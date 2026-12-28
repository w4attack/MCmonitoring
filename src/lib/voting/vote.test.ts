import { afterEach, describe, expect, it, vi } from "vitest";
import { getUtcDay } from "@/lib/utc";
import {
  getClientIp,
  handleVote,
  hashVoterIp,
  parseVoteInput,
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

  it("returns 400 for malformed JSON", async () => {
    const response = await handleVote(voteRequest("{bad"), {
      getSecret: () => secret,
      createRepository: () => fakeRepository(),
      now: () => now,
    });
    expect(response.status).toBe(400);
  });

  it("returns 400 for invalid serverId without touching the repository", async () => {
    const createRepository = vi.fn();
    const response = await handleVote(voteRequest({ serverId: "bad" }), {
      getSecret: () => secret,
      createRepository,
      now: () => now,
    });
    expect(response.status).toBe(400);
    expect(createRepository).not.toHaveBeenCalled();
  });

  it("returns 500 when the voting secret is not configured", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await handleVote(voteRequest({ serverId: SERVER_ID }), {
      getSecret: () => undefined,
      createRepository: () => fakeRepository(),
      now: () => now,
    });
    expect(response.status).toBe(500);
    expect(errorSpy).toHaveBeenCalled();
  });

  it("returns 404 for a missing or non-approved server", async () => {
    const repo = fakeRepository({ isApprovedServer: vi.fn().mockResolvedValue(false) });
    const response = await handleVote(voteRequest({ serverId: SERVER_ID }), {
      getSecret: () => secret,
      createRepository: () => repo,
      now: () => now,
    });
    expect(response.status).toBe(404);
    expect(repo.recordVote).not.toHaveBeenCalled();
  });

  it("stores a hashed vote for the UTC day and returns today's count", async () => {
    const repo = fakeRepository();
    const response = await handleVote(
      voteRequest({ serverId: SERVER_ID }, { "x-forwarded-for": "203.0.113.7, 10.0.0.1" }),
      {
        getSecret: () => secret,
        createRepository: () => repo,
        now: () => now,
      },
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
    const response = await handleVote(voteRequest({ serverId: SERVER_ID }), {
      getSecret: () => secret,
      createRepository: () => repo,
      now: () => now,
    });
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
    const response = await handleVote(voteRequest({ serverId: SERVER_ID }), {
      getSecret: () => secret,
      createRepository: () => repo,
      now: () => now,
    });
    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body).toEqual({ error: "Не удалось сохранить голос. Попробуйте позже." });
    expect(JSON.stringify(body)).not.toContain("password");
    expect(errorSpy).toHaveBeenCalled();
  });
});
