import type { NormalizedServerInput } from "@/lib/validation/server-schema";

export type InsertPendingResult =
  | { outcome: "created" }
  | { outcome: "duplicate_ip_port" }
  | { outcome: "duplicate_slug" };

export interface SubmissionSubmitter {
  id: string;
  username: string;
}

export interface ServerSubmissionRepository {
  findByIpPort(ip: string, port: number): Promise<boolean>;
  slugExists(slug: string): Promise<boolean>;
  insertPending(
    input: NormalizedServerInput,
    slug: string,
    submitter: SubmissionSubmitter | null,
  ): Promise<InsertPendingResult>;
}
