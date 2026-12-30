import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/Alert";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { createAdminServersRepository, type AdminServerCounts } from "@/lib/admin-servers";
import { requireAdminPage } from "@/lib/auth/guard";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Панель управления",
};

export default async function AdminDashboardPage() {
  const admin = await requireAdminPage();
  let counts: AdminServerCounts | null = null;
  let countsFailed = false;

  try {
    counts = await createAdminServersRepository(createAdminClient()).getCounts();
  } catch (error) {
    console.error("Failed to load admin dashboard counts", error);
    countsFailed = true;
  }

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Панель управления
        </h1>
        <p className="text-sm text-muted sm:text-base">
          Добро пожаловать, {admin.email}. Здесь собраны модерация серверов, настройки отображения
          и управление API-ключами.
        </p>
      </header>

      {countsFailed && (
        <Alert variant="warning">
          Не удалось загрузить сводку по серверам. Сами разделы остаются доступны.
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="relative flex flex-col gap-3 overflow-hidden">
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-primary" />
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-foreground">Серверы</h2>
            <p className="text-sm text-muted">
              Модерация заявок, редактирование и удаление серверов.
            </p>
          </div>
          {counts && (
            <div className="rounded-xl border border-border bg-background/60 p-3 text-sm">
              <p className="text-muted">
                Ожидают проверки:{" "}
                <span className="font-mono text-lg font-bold text-warning">{counts.pending}</span>
              </p>
              <p className="mt-1 text-xs text-muted">
                Всего: <span className="font-mono text-foreground">{counts.all}</span> · Одобрено:{" "}
                <span className="font-mono text-foreground">{counts.approved}</span> · Отклонено:{" "}
                <span className="font-mono text-foreground">{counts.rejected}</span>
              </p>
            </div>
          )}
          <div className="mt-auto flex flex-wrap gap-2 pt-1">
            <Link
              href="/admin/servers?status=pending"
              className={buttonClasses({ size: "sm" })}
            >
              Открыть модерацию
            </Link>
            <Link
              href="/admin/servers"
              className={buttonClasses({ variant: "secondary", size: "sm" })}
            >
              Все серверы
            </Link>
          </div>
        </Card>
        <Card className="relative flex flex-col gap-2 overflow-hidden">
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-secondary" />
          <h2 className="text-base font-semibold text-foreground">Настройки</h2>
          <p className="text-sm text-muted">
            Управление тем, какие метрики показывать на публичных страницах.
          </p>
          <div className="mt-auto pt-1">
            <Link
              href="/admin/settings"
              className={buttonClasses({ variant: "secondary", size: "sm" })}
            >
              Настроить отображение
            </Link>
          </div>
        </Card>
        <Card className="relative flex flex-col gap-2 overflow-hidden">
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gold" />
          <h2 className="text-base font-semibold text-foreground">API-ключи</h2>
          <p className="text-sm text-muted">
            Создание и отзыв ключей, статистика запросов публичного API.
          </p>
          <div className="mt-auto pt-1">
            <Link
              href="/admin/api-keys"
              className={buttonClasses({ variant: "secondary", size: "sm" })}
            >
              Управление API-ключами
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
