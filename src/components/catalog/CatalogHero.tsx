import Link from "next/link";
import type { CatalogSummary } from "@/lib/catalog";
import { buttonClasses } from "@/components/ui/Button";
import { PixelTerrain } from "@/components/ui/PixelTerrain";

export function CatalogHero({ summary }: { summary: CatalogSummary | null }) {
  const onlinePercent =
    summary && summary.total > 0
      ? Math.round((summary.online / summary.total) * 100)
      : 0;

  return (
    <section
      aria-labelledby="catalog-hero-heading"
      className="relative overflow-hidden rounded-3xl border border-border bg-surface"
    >
      <div aria-hidden="true" className="blueprint-grid absolute inset-0 opacity-80" />
      <div className="relative flex flex-col gap-7 px-5 pb-20 pt-6 sm:px-8 sm:pb-24 sm:pt-9 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
        <div className="max-w-2xl space-y-5">
          <p className="inline-flex items-center gap-2 rounded-full border border-border bg-background/80 px-3 py-1.5 text-xs font-medium text-muted">
            <span className="status-pulse size-1.5 rounded-full bg-primary" aria-hidden="true" />
            Java и Bedrock · онлайн-статус
          </p>
          <div className="space-y-3">
            <h1
              id="catalog-hero-heading"
              className="text-3xl font-bold tracking-tight text-foreground sm:text-5xl"
            >
              Серверы Minecraft под наблюдением
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-muted sm:text-base">
              Каталог Java и Bedrock серверов с живым статусом, онлайном и аптаймом. Проверяем
              каждые 5 минут, чтобы вы выбирали по актуальным данным.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link href="/add" className={buttonClasses({ size: "lg", className: "w-full sm:w-auto" })}>
              Добавить сервер
            </Link>
            <Link
              href="#catalog"
              className={buttonClasses({ variant: "secondary", size: "lg", className: "w-full sm:w-auto" })}
            >
              Смотреть каталог
            </Link>
          </div>
        </div>

        <div className="relative w-full max-w-md shrink-0 rounded-2xl border border-border bg-background/85 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-foreground">Сводка мониторинга</p>
            {summary ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                <span className="status-pulse size-1.5 rounded-full bg-primary" aria-hidden="true" />
                сейчас
              </span>
            ) : (
              <span className="rounded-full border border-warning/30 bg-warning/10 px-2.5 py-1 text-xs font-medium text-warning">
                нет связи
              </span>
            )}
          </div>

          {summary ? (
            <>
              <dl className="mt-4 grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-border bg-surface/80 px-3 py-2.5">
                  <dt className="text-xs text-muted">Серверов в каталоге</dt>
                  <dd className="mt-1 font-mono text-2xl font-semibold text-foreground">
                    {summary.total}
                  </dd>
                </div>
                <div className="rounded-xl border border-border bg-surface/80 px-3 py-2.5">
                  <dt className="text-xs text-muted">Онлайн сейчас</dt>
                  <dd className="mt-1 font-mono text-2xl font-semibold text-foreground">
                    {summary.online}
                  </dd>
                </div>
                {summary.playersOnline !== null && (
                  <div className="col-span-2 rounded-xl border border-border bg-surface/80 px-3 py-2.5">
                    <dt className="text-xs text-muted">Игроков сейчас</dt>
                    <dd className="mt-1 font-mono text-2xl font-semibold text-foreground">
                      {summary.playersOnline}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between gap-3 text-xs text-muted">
                  <span>Доля онлайн-серверов</span>
                  <span className="font-mono text-foreground">{onlinePercent}%</span>
                </div>
                <div
                  role="progressbar"
                  aria-label="Доля онлайн-серверов"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={onlinePercent}
                  className="h-2 overflow-hidden rounded-full border border-border bg-surface"
                >
                  <div
                    className="h-full rounded-full bg-primary transition-[width]"
                    style={{ width: `${onlinePercent}%` }}
                  />
                </div>
              </div>
            </>
          ) : (
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Не удалось получить сводку. Попробуйте обновить страницу чуть позже.
            </p>
          )}

          <p className="mt-4 border-t border-border/70 pt-3 text-xs text-muted">
            Проверка серверов каждые 5 минут
          </p>
        </div>
      </div>
      <PixelTerrain className="pointer-events-none absolute inset-x-0 bottom-0 h-16 opacity-70 sm:h-20" />
    </section>
  );
}
