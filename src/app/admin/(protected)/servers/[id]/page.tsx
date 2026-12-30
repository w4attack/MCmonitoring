import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminServerEditForm } from "@/components/admin/AdminServerEditForm";
import { Alert } from "@/components/ui/Alert";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  createAdminServersRepository,
  getAdminStatusLabel,
  isServerId,
  type AdminServerDetail,
  type AdminServerStatus,
} from "@/lib/admin-servers";
import { requireAdminPage } from "@/lib/auth/guard";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Редактировать сервер",
};

type AdminServerEditPageProps = {
  params: Promise<{ id: string }>;
};

const STATUS_VARIANTS: Record<AdminServerStatus, BadgeVariant> = {
  pending: "warning",
  approved: "success",
  rejected: "offline",
};

export default async function AdminServerEditPage({ params }: AdminServerEditPageProps) {
  await requireAdminPage();
  const { id } = await params;
  if (!isServerId(id)) notFound();

  let server: AdminServerDetail | null = null;
  let failed = false;

  try {
    server = await createAdminServersRepository(createAdminClient()).getById(id);
  } catch (error) {
    console.error("Failed to load admin server", error);
    failed = true;
  }

  if (failed) {
    return (
      <div className="space-y-5">
        <Alert variant="error">
          Не удалось загрузить сервер. Обновите страницу или попробуйте позже.
        </Alert>
        <Link
          href="/admin/servers"
          className={buttonClasses({ variant: "secondary", size: "sm" })}
        >
          К списку серверов
        </Link>
      </div>
    );
  }

  if (!server) notFound();

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-2">
          <Link
            href="/admin/servers"
            className="inline-flex min-h-9 items-center text-sm font-medium text-secondary hover:text-secondary/80"
          >
            ← К списку серверов
          </Link>
          <h1 className="break-words text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {server.name}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={STATUS_VARIANTS[server.status]}>
              {getAdminStatusLabel(server.status)}
            </Badge>
            {server.verified && <Badge variant="gold">Проверен</Badge>}
            {server.featured && <Badge variant="warning">Рекомендуем</Badge>}
          </div>
          <p className="break-all text-xs text-muted">
            Публичный адрес:{" "}
            <span className="font-mono text-foreground/80">/server/{server.slug}</span>
          </p>
          <div className="flex flex-col gap-1 text-sm sm:flex-row sm:flex-wrap sm:gap-x-6">
            <p className="text-foreground">
              От: <span className="font-medium">{server.submitterUsername ?? "Гость"}</span>
            </p>
            <p className="break-all text-foreground">
              Почта: <span>{server.contactEmail ?? "не указана"}</span>
            </p>
          </div>
        </div>
        {server.status === "approved" && (
          <Link
            href={`/server/${server.slug}`}
            prefetch={false}
            className={buttonClasses({ variant: "secondary", size: "sm", className: "w-fit" })}
          >
            Открыть на сайте
          </Link>
        )}
      </header>

      {server.status === "rejected" && (
        <Alert variant="error" title="Причина отклонения">
          {server.rejectReason ?? "Причина не указана."}
        </Alert>
      )}

      <Card className="space-y-1">
        <p className="text-sm text-muted">
          Статус сервера меняется в списке серверов: одобрение, отклонение и снятие с публикации.
          Здесь можно исправить данные, жанры и флаги.
        </p>
      </Card>

      <AdminServerEditForm server={server} />
    </div>
  );
}
