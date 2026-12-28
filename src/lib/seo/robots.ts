import type { MetadataRoute } from "next";
import { normalizeSiteUrl } from "./site-url";

export function buildRobotsConfig(siteUrl: string): MetadataRoute.Robots {
  const baseUrl = normalizeSiteUrl(siteUrl);
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api/"],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
