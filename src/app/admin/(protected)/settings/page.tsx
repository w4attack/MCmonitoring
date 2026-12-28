import type { Metadata } from "next";
import Link from "next/link";
import { DisplaySettingsForm } from "@/components/admin/DisplaySettingsForm";
import { Alert } from "@/components/ui/Alert";
import { buttonClasses } from "@/components/ui/Button";
import { requireAdminPage } from "@/lib/auth/guard";
import { loadDisplayMetrics, type DisplayMetrics } from "@/lib/settings";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Настройки отображения",
};

export default async function AdminSettingsPage() {
  await requireAdminPage();

  let metrics: DisplayMetrics | null = null;
  let failed = false;
  try {
    metrics = await loadDisplayMetrics(createAdminClient());
  } catch (error) {
    console.error("Failed to load admin display settings", error);
    failed = true;
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Настройки отображения
          </h1>
          <p className="text-sm text-muted sm:text-base">
            Выберите, какие показатели видны посетителям в каталоге и на страницах серверов.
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

      {failed || !metrics ? (
        <Alert variant="error">
          Не удалось загрузить настройки. Обновите страницу или попробуйте позже.
        </Alert>
      ) : (
        <DisplaySettingsForm initialMetrics={metrics} />
      )}
    </div>
  );
}
