import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseVoteRepository } from "@/lib/voting/repository";

const input = {
  serverId: "11111111-1111-4111-8111-111111111111",
  voterHash: "a".repeat(64),
  day: "2026-12-28",
};

function clientWithInsertResult(error: { code?: string; message: string } | null): SupabaseClient {
  return {
    from: () => ({
      insert: async () => ({ error }),
    }),
  } as unknown as SupabaseClient;
}

describe("createSupabaseVoteRepository", () => {
  it("stores a vote when the insert succeeds", async () => {
    const repository = createSupabaseVoteRepository(clientWithInsertResult(null));
    await expect(repository.recordVote(input)).resolves.toEqual({ duplicate: false });
  });

  it("maps the unique violation to a duplicate vote", async () => {
    const repository = createSupabaseVoteRepository(
      clientWithInsertResult({ code: "23505", message: "duplicate key value" }),
    );
    await expect(repository.recordVote(input)).resolves.toEqual({ duplicate: true });
  });

  it("rethrows other database errors with context", async () => {
    const repository = createSupabaseVoteRepository(
      clientWithInsertResult({ code: "42501", message: "permission denied" }),
    );
    await expect(repository.recordVote(input)).rejects.toThrow(
      "recordVote: permission denied",
    );
  });
});
