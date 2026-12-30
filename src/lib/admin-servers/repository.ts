import type { SupabaseClient } from "@supabase/supabase-js";
import type { Edition } from "@/lib/validation/server-schema";
import {
  ADMIN_SERVER_STATUSES,
  type AdminServerCounts,
  type AdminServerDeleteOutcome,
  type AdminServerDetail,
  type AdminServerFlags,
  type AdminServerListItem,
  type AdminServerListQuery,
  type AdminServerListResult,
  type AdminServerMutationOutcome,
  type AdminServerStatus,
  type AdminServerUpdateInput,
  type AdminServerUpdateOutcome,
  type AdminServersRepository,
} from "./types";

const LIST_COLUMNS =
  "id, slug, name, ip, port, edition, status, reject_reason, verified, featured, contact_email, submitted_username, created_at, updated_at";
const DETAIL_COLUMNS = `${LIST_COLUMNS}, description, tags, website_url, discord_url`;

interface AdminServerListRow {
  id: string;
  slug: string;
  name: string;
  ip: string;
  port: number;
  edition: string;
  status: string;
  reject_reason: string | null;
  verified: boolean;
  featured: boolean;
  contact_email: string | null;
  submitted_username: string | null;
  created_at: string;
  updated_at: string;
}

interface AdminServerDetailRow extends AdminServerListRow {
  description: string;
  tags: string[] | null;
  website_url: string | null;
  discord_url: string | null;
}

interface DbError {
  code?: string;
  message?: string;
  details?: string | null;
}

function mapStatus(value: string): AdminServerStatus {
  return value === "approved" || value === "rejected" ? value : "pending";
}

function mapEdition(value: string): Edition {
  return value === "bedrock" ? "bedrock" : "java";
}

function mapListRow(row: AdminServerListRow): AdminServerListItem {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    ip: row.ip,
    port: row.port,
    edition: mapEdition(row.edition),
    status: mapStatus(row.status),
    rejectReason: row.reject_reason,
    verified: Boolean(row.verified),
    featured: Boolean(row.featured),
    contactEmail: row.contact_email,
    submitterUsername: row.submitted_username,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapDetailRow(row: AdminServerDetailRow): AdminServerDetail {
  return {
    ...mapListRow(row),
    description: row.description,
    tags: row.tags ?? [],
    websiteUrl: row.website_url,
    discordUrl: row.discord_url,
  };
}

function isIpPortUniqueViolation(error: DbError): boolean {
  if (error.code !== "23505") return false;
  const text = `${error.message ?? ""} ${error.details ?? ""}`;
  return text.includes("servers_ip_port_unique");
}

export function createAdminServersRepository(client: SupabaseClient): AdminServersRepository {
  return {
    async list({ status, page, pageSize }: AdminServerListQuery): Promise<AdminServerListResult> {
      let query = client
        .from("servers")
        .select(LIST_COLUMNS, { count: "exact" })
        .order("created_at", { ascending: false })
        .order("id", { ascending: true });
      if (status !== "all") query = query.eq("status", status);
      const from = (page - 1) * pageSize;
      const { data, error, count } = await query.range(from, from + pageSize - 1);
      if (error) throw new Error(`listAdminServers: ${error.message}`);
      const rows = (data ?? []) as AdminServerListRow[];
      return { items: rows.map(mapListRow), total: count ?? 0 };
    },

    async getCounts(): Promise<AdminServerCounts> {
      const results = await Promise.all(
        ADMIN_SERVER_STATUSES.map(async (status) => {
          const { count, error } = await client
            .from("servers")
            .select("id", { count: "exact", head: true })
            .eq("status", status);
          if (error) {
            throw new Error(`getAdminServerCounts ${status}: ${error.message}`);
          }
          return [status, count ?? 0] as const;
        }),
      );
      const counts: AdminServerCounts = { all: 0, pending: 0, approved: 0, rejected: 0 };
      for (const [status, count] of results) {
        counts[status] = count;
        counts.all += count;
      }
      return counts;
    },

    async getById(id: string): Promise<AdminServerDetail | null> {
      const { data, error } = await client
        .from("servers")
        .select(DETAIL_COLUMNS)
        .eq("id", id)
        .maybeSingle();
      if (error) throw new Error(`getAdminServer: ${error.message}`);
      return data ? mapDetailRow(data as AdminServerDetailRow) : null;
    },

    async getStatus(id: string): Promise<AdminServerStatus | null> {
      const { data, error } = await client
        .from("servers")
        .select("status")
        .eq("id", id)
        .maybeSingle();
      if (error) throw new Error(`getAdminServerStatus: ${error.message}`);
      if (!data) return null;
      return mapStatus((data as { status: string }).status);
    },

    async update(id: string, input: AdminServerUpdateInput): Promise<AdminServerUpdateOutcome> {
      const { data, error } = await client
        .from("servers")
        .update({
          name: input.data.name,
          ip: input.data.ip,
          port: input.data.port,
          edition: input.data.edition,
          description: input.data.description,
          tags: input.data.tags,
          website_url: input.data.websiteUrl ?? null,
          discord_url: input.data.discordUrl ?? null,
          contact_email: input.data.contactEmail,
          featured: input.featured,
          verified: input.verified,
        })
        .eq("id", id)
        .select("id")
        .maybeSingle();
      if (error) {
        if (isIpPortUniqueViolation(error)) return "duplicate_ip_port";
        throw new Error(`updateAdminServer: ${error.message}`);
      }
      return data ? "updated" : "not_found";
    },

    async setFlags(id: string, flags: AdminServerFlags): Promise<AdminServerMutationOutcome> {
      const { data, error } = await client
        .from("servers")
        .update({ featured: flags.featured, verified: flags.verified })
        .eq("id", id)
        .select("id")
        .maybeSingle();
      if (error) throw new Error(`setAdminServerFlags: ${error.message}`);
      return data ? "updated" : "not_found";
    },

    async approve(id: string): Promise<AdminServerMutationOutcome> {
      const { data, error } = await client
        .from("servers")
        .update({ status: "approved", reject_reason: null })
        .eq("id", id)
        .select("id")
        .maybeSingle();
      if (error) throw new Error(`approveAdminServer: ${error.message}`);
      return data ? "updated" : "not_found";
    },

    async reject(id: string, reason: string): Promise<AdminServerMutationOutcome> {
      const { data, error } = await client
        .from("servers")
        .update({ status: "rejected", reject_reason: reason })
        .eq("id", id)
        .select("id")
        .maybeSingle();
      if (error) throw new Error(`rejectAdminServer: ${error.message}`);
      return data ? "updated" : "not_found";
    },

    async remove(id: string): Promise<AdminServerDeleteOutcome> {
      const { data, error } = await client
        .from("servers")
        .delete()
        .eq("id", id)
        .select("id")
        .maybeSingle();
      if (error) throw new Error(`deleteAdminServer: ${error.message}`);
      return data ? "deleted" : "not_found";
    },
  };
}
