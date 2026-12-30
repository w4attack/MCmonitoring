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
            <div className="flex items-center gap-2">
              <Link
                href="/admin/settings"
                aria-label="Настройки"
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-border bg-background/80 text-foreground transition-colors hover:border-secondary hover:text-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="size-5"
                >
                  <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              </Link>
              <LogoutButton />
            </div>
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
