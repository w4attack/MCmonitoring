import type { Metadata } from "next";
import Link from "next/link";
import { ApiKeysManager } from "@/components/admin/ApiKeysManager";
import { Alert } from "@/components/ui/Alert";
import { buttonClasses } from "@/components/ui/Button";
import { createAdminApiKeysRepository, type AdminApiKeyRecord } from "@/lib/admin-api-keys";
import { requireAdminPage } from "@/lib/auth/guard";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "API-ключи",
};

export default async function AdminApiKeysPage() {
  await requireAdminPage();

  let keys: AdminApiKeyRecord[] | null = null;
  let failed = false;
  try {
    keys = await createAdminApiKeysRepository(createAdminClient()).list();
  } catch (error) {
    console.error("Failed to load admin API keys", error);
    failed = true;
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            API-ключи
          </h1>
          <p className="text-sm text-muted sm:text-base">
            Создавайте ключи доступа к публичному API, отзывайте их и следите за количеством
            запросов.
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

      {failed || !keys ? (
        <Alert variant="error">
          Не удалось загрузить API-ключи. Обновите страницу или попробуйте позже.
        </Alert>
      ) : (
        <ApiKeysManager initialKeys={keys} />
      )}
    </div>
  );
}
