import Link from "next/link";
import type { CatalogServerCardData } from "@/lib/catalog";
import { formatPlayers } from "@/lib/catalog";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

export function ServerCard({ server }: { server: CatalogServerCardData }) {
  const editionLabel = server.edition === "bedrock" ? "Bedrock" : "Java";
  const tags = server.tags.slice(0, 3);

  return (
    <Card className="flex h-full flex-col gap-3 transition-colors hover:border-secondary/60">
      <div className="flex items-start justify-between gap-2">
        <h2 className="min-w-0 break-words text-lg font-semibold leading-snug text-foreground">
          <Link
            href={`/server/${server.slug}`}
            prefetch={false}
            className="hover:text-primary"
          >
            {server.name}
          </Link>
        </h2>
        <StatusBadge status={server.status} />
      </div>

      <div className="flex flex-wrap gap-2">
        <Badge variant="info">{editionLabel}</Badge>
        {server.verified && <Badge variant="gold">Проверен</Badge>}
        {server.featured && <Badge variant="warning">Рекомендуем</Badge>}
        {tags.map((tag) => (
          <Badge key={tag}>{tag}</Badge>
        ))}
      </div>

      <p className="text-sm text-muted">
        Игроков:{" "}
        <span className="font-semibold text-foreground">
          {formatPlayers(server.playersOnline, server.playersMax)}
        </span>
      </p>

      {(server.uptime24h !== null || server.avgPlayers24h !== null) && (
        <p className="text-xs text-muted">
          {server.uptime24h !== null && (
            <>
              Аптайм 24ч:{" "}
              <span className="font-medium text-foreground">{server.uptime24h.toFixed(1)}%</span>
            </>
          )}
          {server.uptime24h !== null && server.avgPlayers24h !== null && " · "}
          {server.avgPlayers24h !== null && (
            <>
              Средний онлайн:{" "}
              <span className="font-medium text-foreground">{server.avgPlayers24h.toFixed(1)}</span>
            </>
          )}
        </p>
      )}

      <p className="mt-auto break-all rounded-lg bg-background px-3 py-2 font-mono text-xs text-secondary">
        {server.ip}:{server.port}
      </p>
    </Card>
  );
}
