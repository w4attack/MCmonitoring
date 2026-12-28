import { CATALOG_PAGE_SIZE } from "./params";
import type { CatalogQuery, CatalogServerCardData } from "./types";

export interface CatalogQueryResult {
  total: number;
  totalPages: number;
  page: number;
  pageItems: CatalogServerCardData[];
}

function matchesName(name: string, query: string): boolean {
  if (!query) return true;
  return name.toLowerCase().includes(query.toLowerCase());
}

function compareNewest(a: CatalogServerCardData, b: CatalogServerCardData): number {
  if (a.featured !== b.featured) return a.featured ? -1 : 1;
  const timeDiff = Date.parse(b.createdAt) - Date.parse(a.createdAt);
  if (timeDiff !== 0) return timeDiff;
  return a.name.localeCompare(b.name, "ru");
}

function comparePlayers(a: CatalogServerCardData, b: CatalogServerCardData): number {
  const diff = (b.playersOnline ?? -1) - (a.playersOnline ?? -1);
  if (diff !== 0) return diff;
  return compareNewest(a, b);
}

function compareUptime(a: CatalogServerCardData, b: CatalogServerCardData): number {
  const diff = (b.uptime24h ?? -1) - (a.uptime24h ?? -1);
  if (diff !== 0) return diff;
  return compareNewest(a, b);
}

export function applyCatalogQuery(
  servers: CatalogServerCardData[],
  query: CatalogQuery,
): CatalogQueryResult {
  const filtered = servers.filter((server) => {
    if (!matchesName(server.name, query.q)) return false;
    if (query.edition && server.edition !== query.edition) return false;
    if (query.tag && !server.tags.includes(query.tag)) return false;
    if (query.onlineOnly && server.status !== "online") return false;
    return true;
  });

  const sorted = [...filtered];
  if (query.sort === "players") sorted.sort(comparePlayers);
  else if (query.sort === "uptime") sorted.sort(compareUptime);
  else sorted.sort(compareNewest);

  const total = sorted.length;
  const totalPages = Math.ceil(total / CATALOG_PAGE_SIZE);
  const start = (query.page - 1) * CATALOG_PAGE_SIZE;
  const pageItems = start >= total ? [] : sorted.slice(start, start + CATALOG_PAGE_SIZE);

  return {
    total,
    totalPages,
    page: query.page,
    pageItems,
  };
}
