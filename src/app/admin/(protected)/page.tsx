import type { Metadata } from "next";
import { Card } from "@/components/ui/Card";
import { requireAdminPage } from "@/lib/auth/guard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Панель управления",
};

export default async function AdminDashboardPage() {
  const admin = await requireAdminPage();

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Панель управления
        </h1>
        <p className="text-sm text-muted sm:text-base">
          Добро пожаловать, {admin.email}. Здесь будут собраны модерация серверов, настройки
          отображения и управление API-ключами.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="space-y-2">
          <h2 className="text-base font-semibold text-foreground">Серверы</h2>
          <p className="text-sm text-muted">
            Модерация заявок, редактирование и удаление серверов.
          </p>
          <p className="text-xs font-medium text-secondary">Раздел скоро появится</p>
        </Card>
        <Card className="space-y-2">
          <h2 className="text-base font-semibold text-foreground">Настройки</h2>
          <p className="text-sm text-muted">
            Управление тем, какие метрики показывать на публичных страницах.
          </p>
          <p className="text-xs font-medium text-secondary">Раздел скоро появится</p>
        </Card>
        <Card className="space-y-2">
          <h2 className="text-base font-semibold text-foreground">API-ключи</h2>
          <p className="text-sm text-muted">
            Создание и отзыв ключей, статистика запросов публичного API.
          </p>
          <p className="text-xs font-medium text-secondary">Раздел скоро появится</p>
        </Card>
      </div>
    </div>
  );
}
