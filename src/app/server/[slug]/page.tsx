import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { formatPlayers } from "@/lib/catalog";
import {
  buildMissingServerMetadata,
  buildServerMetadata,
  getSiteUrl,
} from "@/lib/seo";
import {
  buildServerPageView,
  formatLastCheckTime,
} from "@/lib/server-page";
import {
  loadServerPage,
  type ServerPageLoadResult,
} from "@/lib/server-page/repository";
import { createAdminClient } from "@/lib/supabase/admin";
import { getVisibleChartMetrics } from "@/lib/settings/display-metrics";
import { CopyIpButton } from "@/components/server/CopyIpButton";
import { ServerCharts } from "@/components/server/ServerCharts";
import { VoteButton } from "@/components/server/VoteButton";
import { Alert } from "@/components/ui/Alert";
import { Badge, StatusBadge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";

export const dynamic = "force-dynamic";

type ServerPageProps = {
  params: Promise<{ slug: string }>;
};

async function loadData(
  slug: string,
): Promise<{ data: ServerPageLoadResult | null; failed: boolean }> {
  try {
    const data = await loadServerPage(createAdminClient(), slug);
    return { data, failed: false };
  } catch (error) {
    console.error("Server page load failed:", error instanceof Error ? error.message : error);
    return { data: null, failed: true };
  }
}

const getServerPageData = cache(loadData);

export async function generateMetadata({ params }: ServerPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { data, failed } = await getServerPageData(slug);
  if (failed) return buildMissingServerMetadata("unavailable");
  if (!data) return buildMissingServerMetadata("not_found");
  return buildServerMetadata(data.server, getSiteUrl());
}

export default async function ServerPage({ params }: ServerPageProps) {
  const { slug } = await params;
  const { data, failed } = await getServerPageData(slug);

  const backLink = (
    <Link
      href="/"
      prefetch={false}
      className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-secondary hover:text-primary"
    >
      ← В каталог
    </Link>
  );

  if (failed) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
        {backLink}
        <Alert variant="error" title="Не удалось загрузить сервер">
          Сервис временно недоступен. Попробуйте обновить страницу чуть позже.
        </Alert>
      </div>
    );
  }

  if (!data) notFound();

  const view = buildServerPageView(data.server, data.latestCheck);
  const editionLabel = view.edition === "bedrock" ? "Bedrock" : "Java";
  const lastCheckLabel = formatLastCheckTime(view.lastCheckAt);
  const showCharts = getVisibleChartMetrics(data.displayMetrics).any;
  const { websiteUrl, discordUrl } = view.links;

  const statusBarClass =
    view.status === "online"
      ? "bg-primary"
      : view.status === "offline"
        ? "bg-offline"
        : "bg-border";

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">
      {backLink}

      <header className="relative overflow-hidden rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <div aria-hidden="true" className={`absolute inset-x-0 top-0 h-1 ${statusBarClass}`} />
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={view.status} />
            <Badge variant="info">{editionLabel}</Badge>
            {view.verified && <Badge variant="gold">Проверен</Badge>}
            {view.featured && <Badge variant="warning">Рекомендуем</Badge>}
          </div>
          <h1 className="min-w-0 break-words text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {view.name}
          </h1>
          {view.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {view.tags.map((tag) => (
                <Badge key={tag}>{tag}</Badge>
              ))}
            </div>
          )}
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <Card className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Описание</h2>
            <p className="whitespace-pre-line break-words text-sm leading-relaxed text-foreground/90 sm:text-base">
              {view.description}
            </p>
          </Card>

          {view.waitingForFirstCheck ? (
            <EmptyState
              title="Ждём первую проверку"
              description="Сервер уже в каталоге, но мониторинг ещё не проверял его. Первая проверка обычно занимает до 5 минут."
            />
          ) : (
            <>
              <Card className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <h2 className="text-lg font-semibold text-foreground">Последняя проверка</h2>
                    {data.displayMetrics.lastCheck && lastCheckLabel && (
                      <p className="text-sm text-muted">Проверен: {lastCheckLabel}</p>
                    )}
                    {view.checkNotice && (
                      <p className="text-sm text-warning">{view.checkNotice}</p>
                    )}
                  </div>
                  <StatusBadge status={view.status} />
                </div>

                <dl className="grid gap-3 sm:grid-cols-2">
                  {data.displayMetrics.playersCount && (
                    <div className="rounded-xl border border-border/80 bg-background/60 p-3">
                      <dt className="text-xs text-muted">Игроки онлайн</dt>
                      <dd className="mt-1 font-mono text-base font-semibold text-foreground">
                        {formatPlayers(view.playersOnline, view.playersMax)}
                      </dd>
                    </div>
                  )}
                  <div className="rounded-xl border border-border/80 bg-background/60 p-3">
                    <dt className="text-xs text-muted">Версия</dt>
                    <dd className="mt-1 break-words text-base font-semibold text-foreground">
                      {view.version ?? "—"}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-border/80 bg-background/60 p-3">
                    <dt className="text-xs text-muted">Издание</dt>
                    <dd className="mt-1 text-base font-semibold text-foreground">{editionLabel}</dd>
                  </div>
                  <div className="rounded-xl border border-border/80 bg-background/60 p-3">
                    <dt className="text-xs text-muted">Задержка</dt>
                    <dd className="mt-1 font-mono text-base font-semibold text-foreground">
                      {view.latencyMs !== null ? `${view.latencyMs} мс` : "—"}
                    </dd>
                  </div>
                </dl>

                {view.motd && (
                  <div className="space-y-1.5">
                    <h3 className="text-sm font-medium text-muted">Сообщение сервера (MOTD)</h3>
                    <p className="break-words rounded-xl border border-border/80 border-l-2 border-l-secondary/60 bg-background/60 px-3 py-2 font-mono text-sm text-secondary">
                      {view.motd}
                    </p>
                  </div>
                )}
              </Card>

              {showCharts && (
                <ServerCharts
                  slug={view.slug}
                  initialStats={data.dayStats}
                  metrics={data.displayMetrics}
                />
              )}
            </>
          )}
        </div>

        <aside className="space-y-6">
          <Card className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Подключение</h2>
            <CopyIpButton address={view.address} />
            <p className="text-xs leading-relaxed text-muted">
              Добавьте этот адрес в Minecraft: «Сетевая игра» → «Добавить сервер».
            </p>
            {(websiteUrl || discordUrl) && (
              <div className="flex flex-wrap gap-2 pt-1">
                {websiteUrl && (
                  <a
                    href={websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className={buttonClasses({ variant: "secondary", size: "sm" })}
                  >
                    Сайт сервера
                  </a>
                )}
                {discordUrl && (
                  <a
                    href={discordUrl}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className={buttonClasses({ variant: "secondary", size: "sm" })}
                  >
                    Discord
                  </a>
                )}
              </div>
            )}
          </Card>

          <Card className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Поддержать сервер</h2>
            <p className="text-sm leading-relaxed text-muted">
              Один голос в день помогает серверу подняться в каталоге.
            </p>
            <VoteButton serverId={data.server.id} initialVotesToday={data.votesToday} />
          </Card>
        </aside>
      </div>
    </div>
  );
}
