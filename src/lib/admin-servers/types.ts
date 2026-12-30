import type { NormalizedServerInput } from "@/lib/validation/server-schema";

export const ADMIN_SERVER_STATUSES = ["pending", "approved", "rejected"] as const;
export type AdminServerStatus = (typeof ADMIN_SERVER_STATUSES)[number];
export type AdminServerFilter = AdminServerStatus | "all";

export interface AdminServerCounts {
  all: number;
  pending: number;
  approved: number;
  rejected: number;
}

export interface AdminServerListItem {
  id: string;
  slug: string;
  name: string;
  ip: string;
  port: number;
  edition: "java" | "bedrock";
  status: AdminServerStatus;
  rejectReason: string | null;
  verified: boolean;
  featured: boolean;
  contactEmail: string | null;
  submitterUsername: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminServerDetail extends AdminServerListItem {
  description: string;
  tags: string[];
  websiteUrl: string | null;
  discordUrl: string | null;
}

export interface AdminServerUpdateInput {
  data: NormalizedServerInput;
  featured: boolean;
  verified: boolean;
}

export interface AdminServerFlags {
  featured: boolean;
  verified: boolean;
}

export interface AdminServerListQuery {
  status: AdminServerFilter;
  page: number;
  pageSize: number;
}

export interface AdminServerListResult {
  items: AdminServerListItem[];
  total: number;
}

export type AdminServerUpdateOutcome = "updated" | "duplicate_ip_port" | "not_found";
export type AdminServerMutationOutcome = "updated" | "not_found";
export type AdminServerDeleteOutcome = "deleted" | "not_found";

export interface AdminServersRepository {
  list(query: AdminServerListQuery): Promise<AdminServerListResult>;
  getCounts(): Promise<AdminServerCounts>;
  getById(id: string): Promise<AdminServerDetail | null>;
  getStatus(id: string): Promise<AdminServerStatus | null>;
  update(id: string, input: AdminServerUpdateInput): Promise<AdminServerUpdateOutcome>;
  setFlags(id: string, flags: AdminServerFlags): Promise<AdminServerMutationOutcome>;
  approve(id: string): Promise<AdminServerMutationOutcome>;
  reject(id: string, reason: string): Promise<AdminServerMutationOutcome>;
  remove(id: string): Promise<AdminServerDeleteOutcome>;
}
