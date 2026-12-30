import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServerSubmissionRepository } from "./types";

interface UniqueViolationDetails {
  code?: string;
  message?: string;
  details?: string | null;
}

function isUniqueViolation(error: UniqueViolationDetails): boolean {
  return error.code === "23505";
}

function mentionsConstraint(error: UniqueViolationDetails, constraint: string): boolean {
  const text = `${error.message ?? ""} ${error.details ?? ""}`;
  return text.includes(constraint);
}

export function createSupabaseSubmissionRepository(
  client: SupabaseClient,
): ServerSubmissionRepository {
  return {
    async findByIpPort(ip, port) {
      const { data, error } = await client
        .from("servers")
        .select("id")
        .eq("ip", ip)
        .eq("port", port)
        .maybeSingle();
      if (error) throw new Error(`findByIpPort: ${error.message}`);
      return Boolean(data);
    },

    async slugExists(slug) {
      const { data, error } = await client
        .from("servers")
        .select("id")
        .eq("slug", slug)
        .maybeSingle();
      if (error) throw new Error(`slugExists: ${error.message}`);
      return Boolean(data);
    },

    async insertPending(input, slug, submitter) {
      const { error } = await client.from("servers").insert({
        slug,
        name: input.name,
        ip: input.ip,
        port: input.port,
        edition: input.edition,
        description: input.description,
        tags: input.tags,
        website_url: input.websiteUrl ?? null,
        discord_url: input.discordUrl ?? null,
        contact_email: input.contactEmail,
        submitted_by: submitter?.id ?? null,
        submitted_username: submitter?.username ?? null,
        status: "pending",
      });

      if (!error) return { outcome: "created" };
      if (isUniqueViolation(error)) {
        if (mentionsConstraint(error, "servers_slug_key")) {
          return { outcome: "duplicate_slug" };
        }
        if (mentionsConstraint(error, "servers_ip_port_unique")) {
          return { outcome: "duplicate_ip_port" };
        }
        return { outcome: "duplicate_ip_port" };
      }
      throw new Error(`insertPending: ${error.message}`);
    },
  };
}
