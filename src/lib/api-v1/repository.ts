import type { SupabaseClient } from "@supabase/supabase-js";
import { buildCatalogCards } from "@/lib/catalog/cards";
import { fetchRecentChecks } from "@/lib/catalog/repository";
import type {
  CatalogOnlineStatus,
  CatalogServerCardData,
  CatalogServerRecord,
} from "@/lib/catalog/types";
import { loadServerStats } from "@/lib/stats/server-stats-repository";
import type { Edition } from "@/lib/validation/server-schema";
import type {
  ApiKeyRecord,
  ApiLastCheck,
  ApiServerDetail,
  ApiServerDetailResult,
  ApiServerListResult,
  ApiV1Repository,
} from "./types";

interface ApiServerListRow {
  id: string;
  slug: string;
  name: string;
  ip: string;
  port: number;
  edition: string;
  description: string;
  tags: string[] | null;
  verified: boolean;
  featured: boolean;
  status: string;
  created_at: string;
}

interface ApiServerDetailRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  ip: string;
  port: number;
  edition: string;
  tags: string[] | null;
  website_url: string | null;
  discord_url: string | null;
  verified: boolean;
  featured: boolean;
  created_at: string;
}

interface ApiKeyRow {
  id: string;
  revoked_at: string | null;
}

interface ApiLastCheckRow {
  checked_at: string;
  online: boolean;
  players_online: number | null;
  players_max: number | null;
  latency_ms: number | null;
  version: string | null;
  motd: string | null;
}

function toEdition(value: string): Edition {
  return value === "bedrock" ? "bedrock" : "java";
}

function mapListRow(row: ApiServerListRow): CatalogServerRecord {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    ip: row.ip,
    port: row.port,
    edition: toEdition(row.edition),
    description: row.description,
    tags: row.tags ?? [],
    approvalStatus: row.status === "approved" ? "approved" : "pending",
    verified: Boolean(row.verified),
    featured: Boolean(row.featured),
    createdAt: row.created_at,
  };
}

function mapSummary(card: CatalogServerCardData) {
  return {
    id: card.id,
    slug: card.slug,
    name: card.name,
    ip: card.ip,
    port: card.port,
    edition: card.edition,
    status: card.status as CatalogOnlineStatus,
    playersOnline: card.playersOnline,
    playersMax: card.playersMax,
    tags: card.tags,
    uptime24h: card.uptime24h,
    avgPlayers24h: card.avgPlayers24h,
  };
}

export function createApiV1Repository(client: SupabaseClient): ApiV1Repository {
  return {
    async findActiveKeyByHash(keyHash: string): Promise<ApiKeyRecord | null> {
      const { data, error } = await client
        .from("api_keys")
        .select("id, revoked_at")
        .eq("key_hash", keyHash)
        .maybeSingle();
      if (error) throw new Error(`findActiveKeyByHash: ${error.message}`);
      if (!data) return null;
      const row = data as ApiKeyRow;
      if (row.revoked_at) return null;
      return { id: row.id };
    },

    async listServers({ limit, offset, now }): Promise<ApiServerListResult> {
      const { data, error, count } = await client
        .from("servers")
        .select(
          "id, slug, name, ip, port, edition, description, tags, verified, featured, status, created_at",
          { count: "exact" },
        )
        .eq("status", "approved")
        .order("featured", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id", { ascending: true })
        .range(offset, offset + limit - 1);
      if (error) throw new Error(`listApiServers: ${error.message}`);

      const rows = (data ?? []) as ApiServerListRow[];
      const total = count ?? 0;
      if (rows.length === 0) {
        return { servers: [], pagination: { limit, offset, total } };
      }

      const records = rows.map(mapListRow);
      const checks = await fetchRecentChecks(
        client,
        records.map((record) => record.id),
        now,
      );
      const cards = buildCatalogCards(records, checks, now);
      return {
        servers: cards.map(mapSummary),
        pagination: { limit, offset, total },
      };
    },

    async getServerBySlug(slug: string, now: Date): Promise<ApiServerDetailResult | null> {
      const { data, error } = await client
        .from("servers")
        .select(
          "id, slug, name, description, ip, port, edition, tags, website_url, discord_url, verified, featured, created_at",
        )
        .eq("slug", slug)
        .eq("status", "approved")
        .maybeSingle();
      if (error) throw new Error(`getApiServer server: ${error.message}`);
      if (!data) return null;
      const row = data as ApiServerDetailRow;

      const [checkResult, day, week, month] = await Promise.all([
        client
          .from("server_checks")
          .select("checked_at, online, players_online, players_max, latency_ms, version, motd")
          .eq("server_id", row.id)
          .order("checked_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        loadServerStats(client, row.id, "day", now),
        loadServerStats(client, row.id, "week", now),
        loadServerStats(client, row.id, "month", now),
      ]);
      if (checkResult.error) throw new Error(`getApiServer check: ${checkResult.error.message}`);
      const checkRow = (checkResult.data ?? null) as ApiLastCheckRow | null;
      const status: CatalogOnlineStatus = checkRow
        ? checkRow.online
          ? "online"
          : "offline"
        : "unknown";
      const online = status === "online";

      const server: ApiServerDetail = {
        id: row.id,
        slug: row.slug,
        name: row.name,
        description: row.description,
        ip: row.ip,
        port: row.port,
        edition: toEdition(row.edition),
        tags: row.tags ?? [],
        websiteUrl: row.website_url,
        discordUrl: row.discord_url,
        verified: Boolean(row.verified),
        featured: Boolean(row.featured),
        createdAt: row.created_at,
        status,
        playersOnline: online ? (checkRow?.players_online ?? null) : null,
        playersMax: online ? (checkRow?.players_max ?? null) : null,
      };
      const lastCheck: ApiLastCheck | null = checkRow
        ? {
            checkedAt: checkRow.checked_at,
            online: Boolean(checkRow.online),
            playersOnline: checkRow.players_online,
            playersMax: checkRow.players_max,
            latencyMs: checkRow.latency_ms,
            version: checkRow.version,
            motd: checkRow.motd,
          }
        : null;

      return { server, lastCheck, stats: { day, week, month } };
    },

    async incrementUsage(keyId: string, day: string): Promise<void> {
      const { error } = await client.rpc("increment_api_usage", {
        p_key_id: keyId,
        p_day: day,
      });
      if (error) throw new Error(`incrementApiUsage: ${error.message}`);
    },
  };
}
