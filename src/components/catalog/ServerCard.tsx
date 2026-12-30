import Link from "next/link";
import { cn } from "@/lib/cn";
import type { CatalogServerCardData } from "@/lib/catalog";
import { formatPlayers } from "@/lib/catalog";
import type { DisplayMetrics } from "@/lib/settings/display-metrics";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

const statusBarClasses: Record<CatalogServerCardData["status"], string> = {
  online: "bg-primary",
  offline: "bg-offline",
  unknown: "bg-border",
};

function getMonogram(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "MC";
  return Array.from(trimmed).slice(0, 2).join("").toUpperCase();
}

export function ServerCard({
  server,
  displayMetrics,
}: {
  server: CatalogServerCardData;
  displayMetrics: DisplayMetrics;
}) {
  const editionLabel = server.edition === "bedrock" ? "Bedrock" : "Java";
  const tags = server.tags.slice(0, 3);
  const showPlayers = displayMetrics.playersCount;
  const showUptime = displayMetrics.uptime && server.uptime24h !== null;
  const showAvgPlayers = displayMetrics.avgPlayers && server.avgPlayers24h !== null;
  const hasMetrics = showPlayers || showUptime || showAvgPlayers;

  return (
    <Card className="group relative flex h-full flex-col gap-4 overflow-hidden transition-colors hover:border-secondary/60">
      <div
        aria-hidden="true"
        className={cn("absolute inset-x-0 top-0 h-1", statusBarClasses[server.status])}
      />

      <div className="flex items-start gap-3">
        <div
          aria-hidden="true"
          className="grid size-11 shrink-0 place-items-center rounded-xl border border-border bg-background font-mono text-xs font-bold tracking-tight text-secondary"
        >
          {getMonogram(server.name)}
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <h2 className="min-w-0 break-words text-lg font-semibold leading-snug text-foreground">
              <Link
                href={`/server/${server.slug}`}
                className="transition-colors group-hover:text-primary"
              >
                {server.name}
              </Link>
            </h2>
            <StatusBadge status={server.status} className="shrink-0" />
          </div>
          <p className="line-clamp-2 text-sm leading-relaxed text-muted">{server.description}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Badge variant="info">{editionLabel}</Badge>
        {server.verified && <Badge variant="gold">Проверен</Badge>}
        {server.featured && <Badge variant="warning">Рекомендуем</Badge>}
        {tags.map((tag) => (
          <Badge key={tag}>{tag}</Badge>
        ))}
      </div>

      {hasMetrics && (
        <dl className="flex flex-wrap gap-2">
          {showPlayers && (
            <div className="min-w-[7.5rem] flex-1 rounded-xl border border-border/80 bg-background/60 px-3 py-2">
              <dt className="text-xs text-muted">Игроки</dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold text-foreground">
                {formatPlayers(server.playersOnline, server.playersMax)}
              </dd>
            </div>
          )}
          {showUptime && server.uptime24h !== null && (
            <div className="min-w-[7.5rem] flex-1 rounded-xl border border-border/80 bg-background/60 px-3 py-2">
              <dt className="text-xs text-muted">Аптайм 24ч</dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold text-foreground">
                {server.uptime24h.toFixed(1)}%
              </dd>
            </div>
          )}
          {showAvgPlayers && server.avgPlayers24h !== null && (
            <div className="min-w-[7.5rem] flex-1 rounded-xl border border-border/80 bg-background/60 px-3 py-2">
              <dt className="text-xs text-muted">Средний онлайн</dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold text-foreground">
                {server.avgPlayers24h.toFixed(1)}
              </dd>
            </div>
          )}
        </dl>
      )}

      <div className="mt-auto flex items-center gap-2 rounded-xl border border-border/80 bg-background px-3 py-2.5">
        <span aria-hidden="true" className="size-1.5 shrink-0 rounded-sm bg-secondary" />
        <code className="break-all font-mono text-xs text-secondary">
          {server.ip}:{server.port}
        </code>
      </div>
    </Card>
  );
}
