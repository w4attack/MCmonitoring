import type { MetadataRoute } from "next";
import { buildSitemapEntries, getSiteUrl, loadApprovedServerSitemapEntries } from "@/lib/seo";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  try {
    const servers = await loadApprovedServerSitemapEntries(createAdminClient());
    return buildSitemapEntries(servers, siteUrl);
  } catch (error) {
    console.error("Sitemap load failed:", error instanceof Error ? error.message : error);
    return buildSitemapEntries([], siteUrl);
  }
}
