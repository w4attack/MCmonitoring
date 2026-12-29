import type { SupabaseClient } from "@supabase/supabase-js";
import type { MonitoringRepository, ServerTarget } from "@/lib/monitoring/runner";
import type { Edition } from "@/lib/validation/server-schema";

interface ServerRow {
  id: string;
  ip: string;
  port: number;
  edition: string;
}

interface CheckSampleRow {
  checked_at: string;
  online: boolean;
  players_online: number | null;
}

const PAGE_SIZE = 500;
const DAY_MS = 24 * 60 * 60 * 1000;

export function createSupabaseMonitoringRepository(client: SupabaseClient): MonitoringRepository {
  return {
    async listApprovedServers(): Promise<ServerTarget[]> {
      const result: ServerTarget[] = [];
      for (let from = 0; ; from += PAGE_SIZE) {
        const { data, error } = await client
          .from("servers")
          .select("id, ip, port, edition")
          .eq("status", "approved")
          .order("id", { ascending: true })
          .range(from, from + PAGE_SIZE - 1);
        if (error) throw new Error(`listApprovedServers: ${error.message}`);
        const rows = (data ?? []) as ServerRow[];
        for (const row of rows) {
          result.push({
            id: row.id,
            ip: row.ip,
            port: row.port,
            edition: (row.edition === "bedrock" ? "bedrock" : "java") as Edition,
          });
        }
        if (rows.length < PAGE_SIZE) break;
      }
      return result;
    },

    async saveChecks(rows): Promise<void> {
      if (rows.length === 0) return;
      const payload = rows.map((row) => ({
        server_id: row.serverId,
        bucket_at: row.bucketAt,
        checked_at: row.checkedAt,
        online: row.online,
        players_online: row.playersOnline,
        players_max: row.playersMax,
        latency_ms: row.latencyMs,
        version: row.version,
        motd: row.motd,
      }));
      const { error } = await client
        .from("server_checks")
        .upsert(payload, { onConflict: "server_id,bucket_at" });
      if (error) throw new Error(`saveChecks: ${error.message}`);
    },

    async listChecksForDay(serverId, day) {
      const start = new Date(`${day}T00:00:00.000Z`);
      const end = new Date(start.getTime() + DAY_MS);
      const { data, error } = await client
        .from("server_checks")
        .select("checked_at, online, players_online")
        .eq("server_id", serverId)
        .gte("checked_at", start.toISOString())
        .lt("checked_at", end.toISOString())
        .order("checked_at", { ascending: true });
      if (error) throw new Error(`listChecksForDay: ${error.message}`);
      const rows = (data ?? []) as CheckSampleRow[];
      return rows.map((row) => ({
        checkedAt: row.checked_at,
        online: row.online,
        playersOnline: row.players_online,
      }));
    },

    async upsertDailyStats(rows): Promise<void> {
      if (rows.length === 0) return;
      const updatedAt = new Date().toISOString();
      const payload = rows.map((row) => ({
        server_id: row.serverId,
        day: row.day,
        checks_total: row.checksTotal,
        checks_online: row.checksOnline,
        avg_players: row.avgPlayers,
        peak_players: row.peakPlayers,
        updated_at: updatedAt,
      }));
      const { error } = await client
        .from("server_daily_stats")
        .upsert(payload, { onConflict: "server_id,day" });
      if (error) throw new Error(`upsertDailyStats: ${error.message}`);
    },

    async refreshDailyStats(serverId, day): Promise<void> {
      const { error } = await client.rpc("refresh_server_daily_stats", {
        p_server_id: serverId,
        p_day: day,
      });
      if (error) throw new Error(`refreshDailyStats: ${error.message}`);
    },

    async deleteChecksBefore(cutoff): Promise<number> {
      const { error, count } = await client
        .from("server_checks")
        .delete({ count: "exact" })
        .lt("checked_at", cutoff.toISOString());
      if (error) throw new Error(`deleteChecksBefore: ${error.message}`);
      return count ?? 0;
    },
  };
}
