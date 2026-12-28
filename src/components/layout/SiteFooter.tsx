import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="space-y-1">
          <p className="font-semibold text-foreground">MCmonitoring</p>
          <p>Каталог и мониторинг Minecraft-серверов (Java и Bedrock).</p>
        </div>
        <nav aria-label="Навигация в подвале">
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            <li>
              <Link
                href="/"
                prefetch={false}
                className="inline-flex min-h-9 items-center hover:text-foreground"
              >
                Каталог
              </Link>
            </li>
            <li>
              <Link
                href="/add"
                prefetch={false}
                className="inline-flex min-h-9 items-center hover:text-foreground"
              >
                Добавить сервер
              </Link>
            </li>
            <li>
              <Link
                href="/api-docs"
                prefetch={false}
                className="inline-flex min-h-9 items-center hover:text-foreground"
              >
                API для лаунчеров
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
