import type { SupabaseClient } from "@supabase/supabase-js";
import type { VoteRepository } from "./vote";

export function createSupabaseVoteRepository(client: SupabaseClient): VoteRepository {
  return {
    async isApprovedServer(serverId) {
      const { data, error } = await client
        .from("servers")
        .select("id")
        .eq("id", serverId)
        .eq("status", "approved")
        .maybeSingle();
      if (error) throw new Error(`isApprovedServer: ${error.message}`);
      return Boolean(data);
    },

    async recordVote(input) {
      const { error } = await client.from("votes").insert({
        server_id: input.serverId,
        voter_hash: input.voterHash,
        day: input.day,
      });
      if (error) {
        if (error.code === "23505") return { duplicate: true };
        throw new Error(`recordVote: ${error.message}`);
      }
      return { duplicate: false };
    },

    async countVotesToday(serverId, day) {
      const { count, error } = await client
        .from("votes")
        .select("id", { count: "exact", head: true })
        .eq("server_id", serverId)
        .eq("day", day);
      if (error) throw new Error(`countVotesToday: ${error.message}`);
      return count ?? 0;
    },
  };
}
