import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AdminApiKeyCreateInput,
  AdminApiKeyRecord,
  AdminApiKeyRevokeOutcome,
  AdminApiKeysRepository,
} from "./types";

const KEY_COLUMNS = "id, label, key_prefix, created_at, revoked_at";

interface ApiKeyRow {
  id: string;
  label: string;
  key_prefix: string;
  created_at: string;
  revoked_at: string | null;
}

interface ApiUsageRow {
  key_id: string;
  day: string;
  requests: number | string | null;
}

function mapKeyRow(row: ApiKeyRow): AdminApiKeyRecord {
  return {
    id: row.id,
    label: row.label,
    keyPrefix: row.key_prefix,
    createdAt: row.created_at,
    revokedAt: row.revoked_at,
    totalRequests: 0,
    dailyUsage: [],
  };
}

function toRequestCount(value: number | string | null): number {
  if (typeof value === "number") {
    return Number.isFinite(value) && value > 0 ? Math.trunc(value) : 0;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : 0;
  }
  return 0;
}

export function createAdminApiKeysRepository(client: SupabaseClient): AdminApiKeysRepository {
  return {
    async list(): Promise<AdminApiKeyRecord[]> {
      const { data, error } = await client
        .from("api_keys")
        .select(KEY_COLUMNS)
        .order("created_at", { ascending: false });
      if (error) throw new Error(`listApiKeys: ${error.message}`);

      const rows = (data ?? []) as ApiKeyRow[];
      if (rows.length === 0) return [];
      const records = rows.map(mapKeyRow);
      const byId = new Map(records.map((record) => [record.id, record]));

      const usageResult = await client
        .from("api_usage_daily")
        .select("key_id, day, requests")
        .order("day", { ascending: false });
      if (usageResult.error) {
        throw new Error(`listApiKeys usage: ${usageResult.error.message}`);
      }
      const usageRows = (usageResult.data ?? []) as ApiUsageRow[];
      for (const row of usageRows) {
        const record = byId.get(row.key_id);
        if (!record) continue;
        const requests = toRequestCount(row.requests);
        record.dailyUsage.push({ day: row.day, requests });
        record.totalRequests += requests;
      }
      return records;
    },

    async create(input: AdminApiKeyCreateInput): Promise<AdminApiKeyRecord> {
      const { data, error } = await client
        .from("api_keys")
        .insert({
          label: input.label,
          key_prefix: input.keyPrefix,
          key_hash: input.keyHash,
        })
        .select(KEY_COLUMNS)
        .single();
      if (error) throw new Error(`createApiKey: ${error.message}`);
      if (!data) throw new Error("createApiKey: empty response");
      return mapKeyRow(data as ApiKeyRow);
    },

    async revoke(id: string, revokedAt: string): Promise<AdminApiKeyRevokeOutcome> {
      const { data, error } = await client
        .from("api_keys")
        .select("id, revoked_at")
        .eq("id", id)
        .maybeSingle();
      if (error) throw new Error(`revokeApiKey lookup: ${error.message}`);
      if (!data) return "not_found";
      const row = data as { id: string; revoked_at: string | null };
      if (row.revoked_at) return "already_revoked";

      const { data: updated, error: updateError } = await client
        .from("api_keys")
        .update({ revoked_at: revokedAt })
        .eq("id", id)
        .is("revoked_at", null)
        .select("id");
      if (updateError) throw new Error(`revokeApiKey update: ${updateError.message}`);
      if (!updated || (Array.isArray(updated) && updated.length === 0)) {
        return "already_revoked";
      }
      return "ok";
    },
  };
}
