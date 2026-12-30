import Link from "next/link";
import { BrandMark } from "@/components/ui/BrandMark";
import { getCurrentUser } from "@/lib/accounts";

const navigation = [
  { href: "/", label: "Каталог" },
  { href: "/add", label: "Добавить сервер" },
  { href: "/api-docs", label: "API" },
];

export async function SiteHeader() {
  const user = await getCurrentUser();

  return (
    <header className="border-b border-border/80 bg-background/95 sm:sticky sm:top-0 sm:z-40">
      <div aria-hidden="true" className="pixel-strip h-1 opacity-60" />
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6 sm:py-3">
        <Link
          href="/"
          aria-label="MCmonitoring — на главную"
          className="inline-flex min-h-11 w-fit items-center gap-2.5 rounded-xl"
        >
          <BrandMark />
          <span className="text-base font-bold tracking-tight text-foreground">
            MC<span className="text-primary">monitoring</span>
          </span>
        </Link>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <nav aria-label="Основная навигация">
            <ul className="flex flex-wrap items-center gap-0.5 sm:gap-1">
              {navigation.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-muted transition-colors hover:bg-surface hover:text-foreground"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {user ? (
            <Link
              href="/account"
              title="Личный кабинет"
              className="inline-flex min-h-11 max-w-40 items-center truncate rounded-lg border border-border bg-surface px-3 text-sm font-medium text-foreground transition-colors hover:border-secondary/70 hover:text-secondary"
            >
              {user.username}
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center rounded-lg border border-border bg-surface px-3 text-sm font-medium text-foreground transition-colors hover:border-secondary/70 hover:text-secondary"
            >
              Войти
            </Link>
          )}
          <span className="hidden items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-xs text-muted lg:inline-flex">
            <span className="status-pulse size-1.5 rounded-full bg-primary" aria-hidden="true" />
            Проверка каждые 5 минут
          </span>
        </div>
      </div>
    </header>
  );
}
