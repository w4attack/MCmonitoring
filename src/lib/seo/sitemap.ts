import type { MetadataRoute } from "next";
import { normalizeSiteUrl } from "./site-url";

export interface SitemapServerSource {
  slug: string;
  updatedAt?: string | null;
}

function parseLastModified(value: string | null | undefined): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export function buildSitemapEntries(
  servers: readonly SitemapServerSource[],
  siteUrl: string,
): MetadataRoute.Sitemap {
  const baseUrl = normalizeSiteUrl(siteUrl);
  return [
    {
      url: `${baseUrl}/`,
      changeFrequency: "hourly",
      priority: 1,
    },
    {
      url: `${baseUrl}/add`,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    ...servers.map((server) => ({
      url: `${baseUrl}/server/${encodeURIComponent(server.slug)}`,
      lastModified: parseLastModified(server.updatedAt),
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
  ];
}
