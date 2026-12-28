import type { Metadata } from "next";
import Link from "next/link";
import { AdminServersList } from "@/components/admin/AdminServersList";
import { Alert } from "@/components/ui/Alert";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  ADMIN_SERVERS_PAGE_SIZE,
  buildAdminServersHref,
  createAdminServersRepository,
  parseAdminServersSearchParams,
  type AdminServerFilter,
} from "@/lib/admin-servers";
import { requireAdminPage } from "@/lib/auth/guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { cn } from "@/lib/cn";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Серверы и модерация",
};

type AdminServersPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminServersPage({ searchParams }: AdminServersPageProps) {
  await requireAdminPage();
  const params = await searchParams;
  const query = parseAdminServersSearchParams(params);

  let items: Awaited<
    ReturnType<ReturnType<typeof createAdminServersRepository>["list"]>
  >["items"] = [];
  let total = 0;
  let counts: Awaited<
    ReturnType<ReturnType<typeof createAdminServersRepository>["getCounts"]>
  > | null = null;
  let failed = false;

  try {
    const repository = createAdminServersRepository(createAdminClient());
    const [listResult, countsResult] = await Promise.all([
      repository.list({
        status: query.status,
        page: query.page,
        pageSize: ADMIN_SERVERS_PAGE_SIZE,
      }),
      repository.getCounts(),
    ]);
    items = listResult.items;
    total = listResult.total;
    counts = countsResult;
  } catch (error) {
    console.error("Failed to load admin servers", error);
    failed = true;
  }

  const totalPages = Math.max(1, Math.ceil(total / ADMIN_SERVERS_PAGE_SIZE));
  const outOfRange = !failed && total > 0 && query.page > totalPages;
  const tabs: { value: AdminServerFilter; label: string; count: number }[] = counts
    ? [
        { value: "all", label: "Все", count: counts.all },
        { value: "pending", label: "Ожидают", count: counts.pending },
        { value: "approved", label: "Одобрены", count: counts.approved },
        { value: "rejected", label: "Отклонены", count: counts.rejected },
      ]
    : [];
  const prevHref =
    query.page > 1
      ? buildAdminServersHref({ status: query.status, page: query.page - 1 })
      : null;
  const nextHref =
    query.page < totalPages
      ? buildAdminServersHref({ status: query.status, page: query.page + 1 })
      : null;

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Серверы и модерация
          </h1>
          <p className="text-sm text-muted sm:text-base">
            Проверяйте заявки, управляйте флагами и редактируйте данные серверов.
          </p>
        </div>
        <Link
          href="/admin"
          className={buttonClasses({
            variant: "secondary",
            size: "sm",
            className: "w-fit",
          })}
        >
          Назад в панель
        </Link>
      </header>

      {failed ? (
        <Alert variant="error">
          Не удалось загрузить серверы. Обновите страницу или попробуйте позже.
        </Alert>
      ) : (
        <>
          <nav aria-label="Фильтр серверов по статусу" className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {tabs.map((tab) => {
                const active = query.status === tab.value;
                return (
                  <Link
                    key={tab.value}
                    href={buildAdminServersHref({ status: tab.value })}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary",
                      active
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-surface text-muted hover:border-secondary hover:text-secondary",
                    )}
                  >
                    {tab.label}
                    <span
                      className={cn(
                        "inline-flex min-w-6 items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-semibold",
                        active ? "bg-primary/15 text-primary" : "bg-background text-foreground/80",
                      )}
                    >
                      {tab.count}
                    </span>
                  </Link>
                );
              })}
            </div>
            <p className="text-sm text-muted">
              Ожидают проверки:{" "}
              <span className="font-semibold text-warning">{counts?.pending ?? 0}</span>
              {query.status === "rejected" && (
                <span> · В списке показаны причины отклонения.</span>
              )}
            </p>
          </nav>

          {outOfRange ? (
            <Card className="space-y-3">
              <p className="text-sm text-muted">
                На этой странице серверов нет. Всего страниц: {totalPages}.
              </p>
              <Link
                href={buildAdminServersHref({ status: query.status })}
                className={buttonClasses({ variant: "secondary", size: "sm" })}
              >
                К первой странице
              </Link>
            </Card>
          ) : (
            <AdminServersList servers={items} />
          )}

          {totalPages > 1 && (
            <nav
              aria-label="Страницы списка серверов"
              className="flex flex-wrap items-center justify-between gap-3"
            >
              {prevHref ? (
                <Link
                  href={prevHref}
                  className={buttonClasses({ variant: "secondary", size: "sm" })}
                >
                  Назад
                </Link>
              ) : (
                <span className="inline-flex min-h-9 items-center rounded-lg border border-border px-3 text-sm text-muted opacity-50">
                  Назад
                </span>
              )}
              <span className="text-sm text-muted">
                Страница {query.page} из {totalPages}
              </span>
              {nextHref ? (
                <Link
                  href={nextHref}
                  className={buttonClasses({ variant: "secondary", size: "sm" })}
                >
                  Вперёд
                </Link>
              ) : (
                <span className="inline-flex min-h-9 items-center rounded-lg border border-border px-3 text-sm text-muted opacity-50">
                  Вперёд
                </span>
              )}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
