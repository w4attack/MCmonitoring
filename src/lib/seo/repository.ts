import type { SupabaseClient } from "@supabase/supabase-js";
import type { SitemapServerSource } from "./sitemap";

const BATCH_SIZE = 500;

interface SitemapServerRow {
  slug: string;
  updated_at: string | null;
}

export async function loadApprovedServerSitemapEntries(
  client: SupabaseClient,
): Promise<SitemapServerSource[]> {
  const entries: SitemapServerSource[] = [];
  for (let from = 0; ; from += BATCH_SIZE) {
    const { data, error } = await client
      .from("servers")
      .select("slug, updated_at")
      .eq("status", "approved")
      .order("slug", { ascending: true })
      .range(from, from + BATCH_SIZE - 1);
    if (error) throw new Error(`loadApprovedServerSitemapEntries: ${error.message}`);
    const rows = (data ?? []) as SitemapServerRow[];
    for (const row of rows) {
      entries.push({ slug: row.slug, updatedAt: row.updated_at });
    }
    if (rows.length < BATCH_SIZE) break;
  }
  return entries;
}
