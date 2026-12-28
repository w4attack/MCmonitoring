import { ALLOWED_TAGS, EDITIONS, type Edition } from "@/lib/validation/server-schema";
import type { CatalogQuery, CatalogSort } from "./types";

export const CATALOG_PAGE_SIZE = 24;
const MAX_PAGE = 1_000_000;
const MAX_SEARCH_LENGTH = 100;

function firstValue(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

function parsePage(raw: string | undefined): number {
  if (!raw || !/^\d+$/.test(raw)) return 1;
  const page = Number(raw);
  if (!Number.isSafeInteger(page) || page < 1) return 1;
  return Math.min(page, MAX_PAGE);
}

export function parseCatalogSearchParams(
  input: Record<string, string | string[] | undefined>,
): CatalogQuery {
  const rawQ = firstValue(input.q) ?? "";
  const q = rawQ.trim().slice(0, MAX_SEARCH_LENGTH);

  const rawEdition = firstValue(input.edition);
  const edition = (EDITIONS as readonly string[]).includes(rawEdition ?? "")
    ? (rawEdition as Edition)
    : undefined;

  const rawTag = firstValue(input.tag);
  const tag = (ALLOWED_TAGS as readonly string[]).includes(rawTag ?? "") ? rawTag : undefined;

  const rawOnline = firstValue(input.online);
  const onlineOnly = rawOnline === "1" || rawOnline === "true";

  const rawSort = firstValue(input.sort);
  const sort: CatalogSort =
    rawSort === "newest" || rawSort === "players" || rawSort === "uptime"
      ? rawSort
      : "newest";

  return {
    q,
    edition,
    tag,
    onlineOnly,
    sort,
    page: parsePage(firstValue(input.page)),
  };
}

export function hasActiveFilters(query: CatalogQuery): boolean {
  return Boolean(query.q || query.edition || query.tag || query.onlineOnly);
}

export function buildCatalogHref(query: CatalogQuery): string {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.edition) params.set("edition", query.edition);
  if (query.tag) params.set("tag", query.tag);
  if (query.onlineOnly) params.set("online", "1");
  if (query.sort !== "newest") params.set("sort", query.sort);
  if (query.page > 1) params.set("page", String(query.page));
  const search = params.toString();
  return search ? `/?${search}` : "/";
}
