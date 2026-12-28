import Link from "next/link";

const navigation = [
  { href: "/", label: "Каталог" },
  { href: "/add", label: "Добавить сервер" },
  { href: "/api-docs", label: "API" },
];

export function SiteHeader() {
  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6">
        <Link
          href="/"
          aria-label="MCmonitoring — на главную"
          className="inline-flex min-h-11 w-fit items-center gap-2.5 rounded-lg"
        >
          <span
            aria-hidden="true"
            className="grid size-8 place-items-center rounded-md bg-primary text-sm font-black text-background"
          >
            MC
          </span>
          <span className="text-base font-bold tracking-tight text-foreground">
            MC<span className="text-primary">monitoring</span>
          </span>
        </Link>

        <nav aria-label="Основная навигация">
          <ul className="flex flex-wrap items-center gap-1">
            {navigation.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  prefetch={false}
                  className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-muted transition-colors hover:bg-background hover:text-foreground"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
