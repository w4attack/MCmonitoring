import { aggregateBuckets } from "@/lib/stats/aggregate";
import type { CatalogCheck, CatalogServerCardData, CatalogServerRecord } from "./types";

function toValidDate(value: string | Date): Date | null {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function buildCatalogCards(
  servers: CatalogServerRecord[],
  checksByServer: Record<string, CatalogCheck[]>,
  now: Date = new Date(),
): CatalogServerCardData[] {
  const cards: CatalogServerCardData[] = [];

  for (const server of servers) {
    if (server.approvalStatus !== "approved") continue;

    const checks = (checksByServer[server.id] ?? [])
      .map((check) => ({ check, date: toValidDate(check.checkedAt) }))
      .filter((item): item is { check: CatalogCheck; date: Date } => item.date !== null)
      .sort((a, b) => a.date.getTime() - b.date.getTime());

    const latest = checks.length > 0 ? checks[checks.length - 1] : null;
    const status = latest ? (latest.check.online ? "online" : "offline") : "unknown";
    const playersOnline = latest && latest.check.online ? latest.check.playersOnline : null;
    const playersMax = latest && latest.check.online ? latest.check.playersMax : null;

    const summary = aggregateBuckets(
      checks.map(({ check, date }) => ({
        checkedAt: date,
        online: check.online,
        playersOnline: check.playersOnline,
      })),
      "day",
      now,
    ).summary;

    cards.push({
      id: server.id,
      slug: server.slug,
      name: server.name,
      ip: server.ip,
      port: server.port,
      edition: server.edition,
      description: server.description,
      tags: server.tags,
      verified: server.verified,
      featured: server.featured,
      createdAt: server.createdAt,
      status,
      playersOnline,
      playersMax,
      lastCheckAt: latest ? latest.date.toISOString() : null,
      uptime24h: summary.uptime,
      avgPlayers24h: summary.avgPlayers,
    });
  }

  return cards;
}
