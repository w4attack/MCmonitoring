export interface AdminApiKeyDailyUsage {
  day: string;
  requests: number;
}

export interface AdminApiKeyRecord {
  id: string;
  label: string;
  keyPrefix: string;
  createdAt: string;
  revokedAt: string | null;
  totalRequests: number;
  dailyUsage: AdminApiKeyDailyUsage[];
}

export interface AdminApiKeyCreateInput {
  label: string;
  keyPrefix: string;
  keyHash: string;
}

export type AdminApiKeyRevokeOutcome = "ok" | "not_found" | "already_revoked";

export interface AdminApiKeysRepository {
  list(): Promise<AdminApiKeyRecord[]>;
  create(input: AdminApiKeyCreateInput): Promise<AdminApiKeyRecord>;
  revoke(id: string, revokedAt: string): Promise<AdminApiKeyRevokeOutcome>;
}
