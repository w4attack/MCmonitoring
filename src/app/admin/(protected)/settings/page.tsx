import type { Metadata } from "next";
import Link from "next/link";
import { DisplaySettingsForm } from "@/components/admin/DisplaySettingsForm";
import { SubmissionContactSettingsForm } from "@/components/admin/SubmissionContactSettingsForm";
import { Alert } from "@/components/ui/Alert";
import { buttonClasses } from "@/components/ui/Button";
import { requireAdminPage } from "@/lib/auth/guard";
import {
  loadDisplayMetrics,
  loadSubmissionContactMode,
  type DisplayMetrics,
  type SubmissionContactMode,
} from "@/lib/settings";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Настройки сайта",
};

export default async function AdminSettingsPage() {
  await requireAdminPage();

  const client = createAdminClient();

  let metrics: DisplayMetrics | null = null;
  let metricsFailed = false;
  try {
    metrics = await loadDisplayMetrics(client);
  } catch (error) {
    console.error("Failed to load admin display settings", error);
    metricsFailed = true;
  }

  let contactMode: SubmissionContactMode | null = null;
  let contactFailed = false;
  try {
    contactMode = await loadSubmissionContactMode(client);
  } catch (error) {
    console.error("Failed to load admin submission contact setting", error);
    contactFailed = true;
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Настройки сайта
          </h1>
          <p className="text-sm text-muted sm:text-base">
            Управляйте показателями в каталоге и поведением поля почты в заявках.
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

      {metricsFailed || !metrics ? (
        <Alert variant="error">
          Не удалось загрузить настройки показателей. Обновите страницу или попробуйте позже.
        </Alert>
      ) : (
        <DisplaySettingsForm initialMetrics={metrics} />
      )}

      {contactFailed || !contactMode ? (
        <Alert variant="error">
          Не удалось загрузить настройки почты в заявках. Обновите страницу или попробуйте позже.
        </Alert>
      ) : (
        <SubmissionContactSettingsForm initialMode={contactMode} />
      )}
    </div>
  );
}
