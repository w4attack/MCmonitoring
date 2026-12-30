import type { Metadata } from "next";
import Link from "next/link";
import { LogoutButton } from "@/components/admin/LogoutButton";
import { BrandMark } from "@/components/ui/BrandMark";
import { requireAdminPage } from "@/lib/auth/guard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Админ-панель",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const admin = await requireAdminPage();

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">
      <header className="relative overflow-hidden rounded-2xl border border-border bg-surface p-4 sm:p-5">
        <div aria-hidden="true" className="blueprint-grid absolute inset-0 opacity-60" />
        <div className="relative space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-border bg-background">
                <BrandMark className="size-8" />
              </span>
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-secondary">Админ-панель</p>
                <p className="text-sm text-muted">
                  Вы вошли как <span className="font-medium text-foreground">{admin.email}</span>
                </p>
              </div>
            </div>
            <LogoutButton />
          </div>
          <nav aria-label="Разделы админ-панели">
            <ul className="flex flex-wrap gap-2">
              <li>
                <Link
                  href="/admin"
                  className="inline-flex min-h-11 items-center rounded-xl border border-border bg-background/80 px-3.5 text-sm font-medium text-foreground transition-colors hover:border-secondary hover:text-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
                >
                  Панель
                </Link>
              </li>
              <li>
                <Link
                  href="/admin/servers"
                  className="inline-flex min-h-11 items-center rounded-xl border border-border bg-background/80 px-3.5 text-sm font-medium text-foreground transition-colors hover:border-secondary hover:text-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
                >
                  Серверы и модерация
                </Link>
              </li>
              <li>
                <Link
                  href="/admin/settings"
                  className="inline-flex min-h-11 items-center rounded-xl border border-border bg-background/80 px-3.5 text-sm font-medium text-foreground transition-colors hover:border-secondary hover:text-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
                >
                  Настройки
                </Link>
              </li>
              <li>
                <Link
                  href="/admin/api-keys"
                  className="inline-flex min-h-11 items-center rounded-xl border border-border bg-background/80 px-3.5 text-sm font-medium text-foreground transition-colors hover:border-secondary hover:text-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
                >
                  API-ключи
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      </header>
      {children}
    </div>
  );
}
