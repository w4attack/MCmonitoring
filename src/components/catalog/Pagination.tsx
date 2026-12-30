import Link from "next/link";
import type { CatalogQuery } from "@/lib/catalog";
import { buildCatalogHref } from "@/lib/catalog";
import { buttonClasses } from "@/components/ui/Button";

export function Pagination({
  query,
  page,
  totalPages,
}: {
  query: CatalogQuery;
  page: number;
  totalPages: number;
}) {
  if (totalPages <= 1) return null;

  const prevHref = page > 1 ? buildCatalogHref({ ...query, page: page - 1 }) : null;
  const nextHref = page < totalPages ? buildCatalogHref({ ...query, page: page + 1 }) : null;

  return (
    <nav
      aria-label="Страницы каталога"
      className="flex flex-wrap items-center justify-between gap-3"
    >
      {prevHref ? (
        <Link href={prevHref} className={buttonClasses({ variant: "secondary", size: "sm" })}>
          Назад
        </Link>
      ) : (
        <span className="inline-flex min-h-9 items-center rounded-xl border border-border px-3 text-sm text-muted opacity-50">
          Назад
        </span>
      )}
      <span className="text-sm text-muted">
        Страница {page} из {totalPages}
      </span>
      {nextHref ? (
        <Link href={nextHref} className={buttonClasses({ variant: "secondary", size: "sm" })}>
          Вперёд
        </Link>
      ) : (
        <span className="inline-flex min-h-9 items-center rounded-xl border border-border px-3 text-sm text-muted opacity-50">
          Вперёд
        </span>
      )}
    </nav>
  );
}
