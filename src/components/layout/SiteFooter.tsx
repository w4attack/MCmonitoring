import Link from "next/link";
import { BrandMark } from "@/components/ui/BrandMark";

export function SiteFooter() {
  return (
    <footer className="mt-4 border-t border-border bg-surface">
      <div aria-hidden="true" className="pixel-strip h-1 opacity-70" />
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-7 text-sm text-muted sm:flex-row sm:items-start sm:justify-between sm:px-6">
        <div className="flex items-start gap-3">
          <BrandMark className="size-9" />
          <div className="space-y-1">
            <p className="font-semibold text-foreground">MCmonitoring</p>
            <p className="max-w-sm leading-relaxed">
              Каталог и мониторинг Minecraft-серверов Java и Bedrock.
            </p>
          </div>
        </div>
        <nav aria-label="Навигация в подвале">
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            <li>
              <Link href="/" className="inline-flex min-h-9 items-center hover:text-foreground">
                Каталог
              </Link>
            </li>
            <li>
              <Link href="/add" className="inline-flex min-h-9 items-center hover:text-foreground">
                Добавить сервер
              </Link>
            </li>
            <li>
              <Link
                href="/api-docs"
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
