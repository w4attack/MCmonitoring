import type { Metadata } from "next";
import Link from "next/link";
import {
  applyCatalogQuery,
  buildCatalogHref,
  buildCatalogSummary,
  getCatalogEmptyView,
  hasActiveFilters,
  parseCatalogSearchParams,
  type CatalogServerCardData,
} from "@/lib/catalog";
import { fetchCatalogCards } from "@/lib/catalog/repository";
import {
  DEFAULT_DISPLAY_METRICS,
  type DisplayMetrics,
} from "@/lib/settings/display-metrics";
import { loadDisplayMetrics } from "@/lib/settings/repository";
import { createAdminClient } from "@/lib/supabase/admin";
import { CatalogFilters } from "@/components/catalog/CatalogFilters";
import { CatalogHero } from "@/components/catalog/CatalogHero";
import { Pagination } from "@/components/catalog/Pagination";
import { ServerCard } from "@/components/catalog/ServerCard";
import { Alert } from "@/components/ui/Alert";
import { buttonClasses } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Каталог Minecraft-серверов",
  description:
    "Каталог Minecraft-серверов Java и Bedrock: онлайн-статус, игроки, аптайм, графики и голосование.",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function loadCatalogData(): Promise<{
  cards: CatalogServerCardData[];
  displayMetrics: DisplayMetrics;
  failed: boolean;
}> {
  try {
    const client = createAdminClient();
    const [cards, displayMetrics] = await Promise.all([
      fetchCatalogCards(client),
      loadDisplayMetrics(client).catch((error) => {
        console.error(
          "Display settings load failed:",
          error instanceof Error ? error.message : error,
        );
        return DEFAULT_DISPLAY_METRICS;
      }),
    ]);
    return { cards, displayMetrics, failed: false };
  } catch (error) {
    console.error("Catalog load failed:", error instanceof Error ? error.message : error);
    return { cards: [], displayMetrics: DEFAULT_DISPLAY_METRICS, failed: true };
  }
}

export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const resolvedParams = await searchParams;
  const query = parseCatalogSearchParams(resolvedParams);
  const { cards, displayMetrics, failed } = await loadCatalogData();

  if (failed) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">
        <CatalogHero summary={null} />
        <Alert variant="error" title="Не удалось загрузить каталог">
          Сервис проверки временно недоступен. Попробуйте обновить страницу чуть позже.
        </Alert>
      </div>
    );
  }

  const summary = buildCatalogSummary(cards, displayMetrics);
  const result = applyCatalogQuery(cards, query);
  const emptyView = getCatalogEmptyView({
    total: result.total,
    hasFilters: hasActiveFilters(query),
    page: query.page,
    totalPages: result.totalPages,
  });

  const emptyHref =
    emptyView?.actionKind === "add"
      ? "/add"
      : emptyView?.actionKind === "first-page"
        ? buildCatalogHref({ ...query, page: 1 })
        : "/";

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-6 sm:px-6 sm:py-10">
      <CatalogHero summary={summary} />

      <section id="catalog" aria-labelledby="catalog-heading" className="scroll-mt-24 space-y-5">
        <div className="flex flex-col gap-2 border-b border-border/70 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h2
              id="catalog-heading"
              className="text-xl font-bold tracking-tight text-foreground sm:text-2xl"
            >
              Серверы в каталоге
            </h2>
            <p className="text-sm text-muted">
              Выберите сервер по изданию, жанру или текущему онлайну.
            </p>
          </div>
          {!emptyView && (
            <p className="text-sm text-muted">
              Найдено серверов:{" "}
              <span className="font-mono font-semibold text-foreground">{result.total}</span>
            </p>
          )}
        </div>

        <CatalogFilters query={query} />

        {emptyView ? (
          <EmptyState
            title={emptyView.title}
            description={emptyView.description}
            action={
              <Link
                href={emptyHref}
                className={buttonClasses({
                  variant: emptyView.actionKind === "add" ? "primary" : "secondary",
                })}
              >
                {emptyView.actionLabel}
              </Link>
            }
          />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {result.pageItems.map((server) => (
                <ServerCard key={server.id} server={server} displayMetrics={displayMetrics} />
              ))}
            </div>
            <Pagination query={query} page={query.page} totalPages={result.totalPages} />
          </>
        )}
      </section>
    </div>
  );
}
