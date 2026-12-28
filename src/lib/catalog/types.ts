import type { Edition } from "@/lib/validation/server-schema";

export type CatalogSort = "newest" | "players" | "uptime";
export type ApprovalStatus = "pending" | "approved" | "rejected";
export type CatalogOnlineStatus = "online" | "offline" | "unknown";

export interface CatalogQuery {
  q: string;
  edition?: Edition;
  tag?: string;
  onlineOnly: boolean;
  sort: CatalogSort;
  page: number;
}

export interface CatalogServerRecord {
  id: string;
  slug: string;
  name: string;
  ip: string;
  port: number;
  edition: Edition;
  description: string;
  tags: string[];
  approvalStatus: ApprovalStatus;
  verified: boolean;
  featured: boolean;
  createdAt: string;
}

export interface CatalogCheck {
  checkedAt: string | Date;
  online: boolean;
  playersOnline: number | null;
  playersMax: number | null;
}

export interface CatalogServerCardData {
  id: string;
  slug: string;
  name: string;
  ip: string;
  port: number;
  edition: Edition;
  description: string;
  tags: string[];
  verified: boolean;
  featured: boolean;
  createdAt: string;
  status: CatalogOnlineStatus;
  playersOnline: number | null;
  playersMax: number | null;
  lastCheckAt: string | null;
  uptime24h: number | null;
  avgPlayers24h: number | null;
}
