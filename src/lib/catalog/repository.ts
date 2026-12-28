import type { SupabaseClient } from "@supabase/supabase-js";
import type { Edition } from "@/lib/validation/server-schema";
import { buildCatalogCards } from "./cards";
import type { CatalogCheck, CatalogServerCardData, CatalogServerRecord } from "./types";

const SERVER_BATCH = 500;
const CHECK_SERVER_CHUNK = 50;
const CHECK_BATCH = 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

interface ServerDbRow {
  id: string;
  slug: string;
  name: string;
  ip: string;
  port: number;
  edition: string;
  description: string;
  tags: string[] | null;
  status: string;
  verified: boolean;
  featured: boolean;
  created_at: string;
}

interface CheckDbRow {
  server_id: string;
  checked_at: string;
  online: boolean;
  players_online: number | null;
  players_max: number | null;
}

function mapServerRow(row: ServerDbRow): CatalogServerRecord {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    ip: row.ip,
    port: row.port,
    edition: (row.edition === "bedrock" ? "bedrock" : "java") as Edition,
    description: row.description,
    tags: row.tags ?? [],
    approvalStatus:
      row.status === "approved" || row.status === "rejected" ? row.status : "pending",
    verified: Boolean(row.verified),
    featured: Boolean(row.featured),
    createdAt: row.created_at,
  };
}

export async function fetchApprovedServers(client: SupabaseClient): Promise<CatalogServerRecord[]> {
  const records: CatalogServerRecord[] = [];
  for (let from = 0; ; from += SERVER_BATCH) {
    const { data, error } = await client
      .from("servers")
      .select(
        "id, slug, name, ip, port, edition, description, tags, status, verified, featured, created_at",
      )
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .range(from, from + SERVER_BATCH - 1);
    if (error) throw new Error(`fetchApprovedServers: ${error.message}`);
    const rows = (data ?? []) as ServerDbRow[];
    for (const row of rows) records.push(mapServerRow(row));
    if (rows.length < SERVER_BATCH) break;
  }
  return records;
}

export async function fetchRecentChecks(
  client: SupabaseClient,
  serverIds: string[],
  now: Date,
): Promise<Record<string, CatalogCheck[]>> {
  const result: Record<string, CatalogCheck[]> = {};
  const since = new Date(now.getTime() - DAY_MS).toISOString();

  for (let i = 0; i < serverIds.length; i += CHECK_SERVER_CHUNK) {
    const ids = serverIds.slice(i, i + CHECK_SERVER_CHUNK);
    for (let from = 0; ; from += CHECK_BATCH) {
      const { data, error } = await client
        .from("server_checks")
        .select("server_id, checked_at, online, players_online, players_max")
        .in("server_id", ids)
        .gte("checked_at", since)
        .order("server_id", { ascending: true })
        .order("checked_at", { ascending: true })
        .range(from, from + CHECK_BATCH - 1);
      if (error) throw new Error(`fetchRecentChecks: ${error.message}`);
      const rows = (data ?? []) as CheckDbRow[];
      for (const row of rows) {
        const list = result[row.server_id] ?? [];
        list.push({
          checkedAt: row.checked_at,
          online: row.online,
          playersOnline: row.players_online,
          playersMax: row.players_max,
        });
        result[row.server_id] = list;
      }
      if (rows.length < CHECK_BATCH) break;
    }
  }

  return result;
}

export async function fetchCatalogCards(
  client: SupabaseClient,
  now: Date = new Date(),
): Promise<CatalogServerCardData[]> {
  const servers = await fetchApprovedServers(client);
  if (servers.length === 0) return [];
  const checks = await fetchRecentChecks(
    client,
    servers.map((server) => server.id),
    now,
  );
  return buildCatalogCards(servers, checks, now);
}
