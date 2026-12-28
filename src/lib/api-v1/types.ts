import type { AggregatedPeriod } from "@/lib/stats/aggregate";
import type { CatalogOnlineStatus } from "@/lib/catalog/types";
import type { Edition } from "@/lib/validation/server-schema";

export interface ApiKeyRecord {
  id: string;
}

export interface ApiServerSummary {
  id: string;
  slug: string;
  name: string;
  ip: string;
  port: number;
  edition: Edition;
  status: CatalogOnlineStatus;
  playersOnline: number | null;
  playersMax: number | null;
  tags: string[];
  uptime24h: number | null;
  avgPlayers24h: number | null;
}

export interface ApiServerListResult {
  servers: ApiServerSummary[];
  pagination: {
    limit: number;
    offset: number;
    total: number;
  };
}

export interface ApiServerDetail {
  id: string;
  slug: string;
  name: string;
  description: string;
  ip: string;
  port: number;
  edition: Edition;
  tags: string[];
  websiteUrl: string | null;
  discordUrl: string | null;
  verified: boolean;
  featured: boolean;
  createdAt: string;
  status: CatalogOnlineStatus;
  playersOnline: number | null;
  playersMax: number | null;
}

export interface ApiLastCheck {
  checkedAt: string;
  online: boolean;
  playersOnline: number | null;
  playersMax: number | null;
  latencyMs: number | null;
  version: string | null;
  motd: string | null;
}

export interface ApiServerStats {
  day: AggregatedPeriod;
  week: AggregatedPeriod;
  month: AggregatedPeriod;
}

export interface ApiServerDetailResult {
  server: ApiServerDetail;
  lastCheck: ApiLastCheck | null;
  stats: ApiServerStats;
}

export interface ApiV1Repository {
  findActiveKeyByHash(keyHash: string): Promise<ApiKeyRecord | null>;
  listServers(input: { limit: number; offset: number; now: Date }): Promise<ApiServerListResult>;
  getServerBySlug(slug: string, now: Date): Promise<ApiServerDetailResult | null>;
  incrementUsage(keyId: string, day: string): Promise<void>;
}
