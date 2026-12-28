import type { Edition } from "@/lib/validation/server-schema";

export interface ServerPageRecord {
  id: string;
  slug: string;
  name: string;
  ip: string;
  port: number;
  edition: Edition;
  description: string;
  tags: string[];
  websiteUrl: string | null;
  discordUrl: string | null;
  verified: boolean;
  featured: boolean;
  createdAt: string;
}

export interface ServerPageCheck {
  checkedAt: string | Date;
  online: boolean;
  playersOnline: number | null;
  playersMax: number | null;
  latencyMs: number | null;
  version: string | null;
  motd: string | null;
}

export type ServerPageStatus = "online" | "offline" | "unknown";

export interface ServerPageView {
  id: string;
  slug: string;
  name: string;
  description: string;
  edition: Edition;
  tags: string[];
  verified: boolean;
  featured: boolean;
  status: ServerPageStatus;
  waitingForFirstCheck: boolean;
  checkNotice: string | null;
  lastCheckAt: string | null;
  playersOnline: number | null;
  playersMax: number | null;
  version: string | null;
  motd: string | null;
  latencyMs: number | null;
  address: string;
  links: {
    websiteUrl: string | null;
    discordUrl: string | null;
  };
}
