import type { SupabaseClient } from "@supabase/supabase-js";
import { loadDisplayMetrics, type DisplayMetrics } from "@/lib/settings";
import type { AggregatedPeriod } from "@/lib/stats/aggregate";
import { loadServerStats } from "@/lib/stats/server-stats-repository";
import { getUtcDay } from "@/lib/utc";
import type { Edition } from "@/lib/validation/server-schema";
import type { ServerPageCheck, ServerPageRecord } from "./types";

interface ServerRow {
  id: string;
  slug: string;
  name: string;
  ip: string;
  port: number;
  edition: string;
  description: string;
  tags: string[] | null;
  website_url: string | null;
  discord_url: string | null;
  verified: boolean;
  featured: boolean;
  created_at: string;
}

interface CheckRow {
  checked_at: string;
  online: boolean;
  players_online: number | null;
  players_max: number | null;
  latency_ms: number | null;
  version: string | null;
  motd: string | null;
}

export interface ServerPageLoadResult {
  server: ServerPageRecord;
  latestCheck: ServerPageCheck | null;
  votesToday: number;
  displayMetrics: DisplayMetrics;
  dayStats: AggregatedPeriod;
}

function mapServerRow(row: ServerRow): ServerPageRecord {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    ip: row.ip,
    port: row.port,
    edition: (row.edition === "bedrock" ? "bedrock" : "java") as Edition,
    description: row.description,
    tags: row.tags ?? [],
    websiteUrl: row.website_url,
    discordUrl: row.discord_url,
    verified: Boolean(row.verified),
    featured: Boolean(row.featured),
    createdAt: row.created_at,
  };
}

export async function loadServerPage(
  client: SupabaseClient,
  slug: string,
  now: Date = new Date(),
): Promise<ServerPageLoadResult | null> {
  const { data: serverData, error: serverError } = await client
    .from("servers")
    .select(
      "id, slug, name, ip, port, edition, description, tags, website_url, discord_url, verified, featured, created_at",
    )
    .eq("slug", slug)
    .eq("status", "approved")
    .maybeSingle();
  if (serverError) throw new Error(`loadServerPage server: ${serverError.message}`);
  if (!serverData) return null;

  const server = mapServerRow(serverData as ServerRow);
  const day = getUtcDay(now);

  const [checkResult, votesResult, displayMetrics, dayStats] = await Promise.all([
    client
      .from("server_checks")
      .select("checked_at, online, players_online, players_max, latency_ms, version, motd")
      .eq("server_id", server.id)
      .order("checked_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    client
      .from("votes")
      .select("id", { count: "exact", head: true })
      .eq("server_id", server.id)
      .eq("day", day),
    loadDisplayMetrics(client),
    loadServerStats(client, server.id, "day", now),
  ]);

  if (checkResult.error) throw new Error(`loadServerPage check: ${checkResult.error.message}`);
  if (votesResult.error) throw new Error(`loadServerPage votes: ${votesResult.error.message}`);

  const row = checkResult.data as CheckRow | null;
  const latestCheck: ServerPageCheck | null = row
    ? {
        checkedAt: row.checked_at,
        online: row.online,
        playersOnline: row.players_online,
        playersMax: row.players_max,
        latencyMs: row.latency_ms,
        version: row.version,
        motd: row.motd,
      }
    : null;

  return {
    server,
    latestCheck,
    votesToday: votesResult.count ?? 0,
    displayMetrics,
    dayStats,
  };
}
