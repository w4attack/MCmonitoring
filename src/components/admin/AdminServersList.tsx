"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  getAdminStatusLabel,
  type AdminServerFlags,
  type AdminServerListItem,
  type AdminServerStatus,
} from "@/lib/admin-servers";
import { Alert } from "@/components/ui/Alert";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Textarea } from "@/components/ui/Textarea";

const STATUS_VARIANTS: Record<AdminServerStatus, BadgeVariant> = {
  pending: "warning",
  approved: "success",
  rejected: "offline",
};

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return `${new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(date)} UTC`;
}

async function parseJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function parseErrors(data: unknown): { error: string | null; errors: Record<string, string> } {
  if (!data || typeof data !== "object") return { error: null, errors: {} };
  const record = data as Record<string, unknown>;
  const error = typeof record.error === "string" ? record.error : null;
  const errors: Record<string, string> = {};
  if (record.errors && typeof record.errors === "object" && !Array.isArray(record.errors)) {
    for (const [key, value] of Object.entries(record.errors as Record<string, unknown>)) {
      if (typeof value === "string") errors[key] = value;
    }
  }
  return { error, errors };
}

export function AdminServersList({ servers }: { servers: AdminServerListItem[] }) {
  const router = useRouter();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ variant: "success" | "error"; message: string } | null>(
    null,
  );
  const [flagOverrides, setFlagOverrides] = useState<Record<string, AdminServerFlags>>({});
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectFieldError, setRejectFieldError] = useState<string | null>(null);
  const [rejectFormError, setRejectFormError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  function resetRejectForm() {
    setRejectingId(null);
    setRejectReason("");
    setRejectFieldError(null);
    setRejectFormError(null);
  }

  async function approve(server: AdminServerListItem) {
    const key = `${server.id}:approve`;
    setBusyKey(key);
    setNotice(null);
    resetRejectForm();
    setDeletingId(null);
    try {
      const response = await fetch(`/api/admin/servers/${server.id}/moderation`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve" }),
      });
      const data = await parseJson(response);
      if (!response.ok) {
        const parsed = parseErrors(data);
        setNotice({
          variant: "error",
          message: parsed.error ?? "Не удалось одобрить сервер. Попробуйте позже.",
        });
        return;
      }
      setNotice({ variant: "success", message: `Сервер «${server.name}» одобрен.` });
      router.refresh();
    } catch {
      setNotice({
        variant: "error",
        message: "Не удалось связаться с сервером. Проверьте подключение и попробуйте ещё раз.",
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function setFlags(server: AdminServerListItem, field: "featured" | "verified", value: boolean) {
    const key = `${server.id}:flags`;
    const current = flagOverrides[server.id] ?? {
      featured: server.featured,
      verified: server.verified,
    };
    const payload = { ...current, [field]: value };
    setFlagOverrides((previous) => ({ ...previous, [server.id]: payload }));
    setBusyKey(key);
    setNotice(null);

    function revert() {
      setFlagOverrides((previous) => ({ ...previous, [server.id]: current }));
    }

    try {
      const response = await fetch(`/api/admin/servers/${server.id}/flags`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await parseJson(response);
      if (!response.ok) {
        revert();
        const parsed = parseErrors(data);
        setNotice({
          variant: "error",
          message: parsed.error ?? "Не удалось сохранить флаги. Попробуйте позже.",
        });
        return;
      }
      setNotice({ variant: "success", message: "Флаги сервера сохранены." });
      router.refresh();
    } catch {
      revert();
      setNotice({
        variant: "error",
        message: "Не удалось связаться с сервером. Проверьте подключение и попробуйте ещё раз.",
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function reject(event: FormEvent<HTMLFormElement>, server: AdminServerListItem) {
    event.preventDefault();
    const key = `${server.id}:reject`;
    if (!rejectReason.trim()) {
      setRejectFieldError("Укажите причину отклонения");
      setRejectFormError(null);
      return;
    }
    setBusyKey(key);
    setNotice(null);
    setRejectFieldError(null);
    setRejectFormError(null);
    try {
      const response = await fetch(`/api/admin/servers/${server.id}/moderation`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reject", reason: rejectReason }),
      });
      const data = await parseJson(response);
      if (!response.ok) {
        const parsed = parseErrors(data);
        if (parsed.errors.reason) {
          setRejectFieldError(parsed.errors.reason);
        } else {
          setRejectFormError(parsed.error ?? "Не удалось отклонить сервер. Попробуйте позже.");
        }
        return;
      }
      setNotice({ variant: "success", message: `Сервер «${server.name}» отклонён.` });
      resetRejectForm();
      router.refresh();
    } catch {
      setRejectFormError(
        "Не удалось связаться с сервером. Проверьте подключение и попробуйте ещё раз.",
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function remove(server: AdminServerListItem) {
    const key = `${server.id}:delete`;
    setBusyKey(key);
    setNotice(null);
    try {
      const response = await fetch(`/api/admin/servers/${server.id}`, { method: "DELETE" });
      const data = await parseJson(response);
      if (!response.ok) {
        const parsed = parseErrors(data);
        setNotice({
          variant: "error",
          message: parsed.error ?? "Не удалось удалить сервер. Попробуйте позже.",
        });
        return;
      }
      setNotice({ variant: "success", message: `Сервер «${server.name}» удалён.` });
      setDeletingId(null);
      router.refresh();
    } catch {
      setNotice({
        variant: "error",
        message: "Не удалось связаться с сервером. Проверьте подключение и попробуйте ещё раз.",
      });
    } finally {
      setBusyKey(null);
    }
  }

  if (servers.length === 0) {
    return (
      <Card>
        <p className="text-sm text-muted">Серверов с выбранным статусом нет.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {notice && <Alert variant={notice.variant}>{notice.message}</Alert>}

      {servers.map((server) => {
        const busy = busyKey !== null && busyKey.startsWith(`${server.id}:`);
        const editionLabel = server.edition === "bedrock" ? "Bedrock" : "Java";
        const flags = flagOverrides[server.id] ?? {
          featured: server.featured,
          verified: server.verified,
        };
        return (
          <Card key={server.id} className="space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="break-words text-lg font-semibold text-foreground">
                    {server.name}
                  </h2>
                  <Badge variant={STATUS_VARIANTS[server.status]}>
                    {getAdminStatusLabel(server.status)}
                  </Badge>
                  {flags.verified && <Badge variant="gold">Проверен</Badge>}
                  {flags.featured && <Badge variant="warning">Рекомендуем</Badge>}
                </div>
                <p className="break-all text-xs text-muted">
                  slug: <span className="font-mono text-foreground/80">{server.slug}</span> · ID:{" "}
                  <span className="font-mono text-foreground/80">{server.id}</span>
                </p>
                <div className="flex flex-col gap-1 text-sm sm:flex-row sm:flex-wrap sm:gap-x-6">
                  <p className="text-foreground">
                    От:{" "}
                    <span className="font-medium">{server.submitterUsername ?? "Гость"}</span>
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
                  className={buttonClasses({ variant: "ghost", size: "sm", className: "w-fit" })}
                >
                  Открыть на сайте
                </Link>
              )}
            </div>

            <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div className="min-w-0 rounded-lg bg-background/60 p-3">
                <dt className="text-xs text-muted">Адрес</dt>
                <dd className="mt-1 break-all font-mono text-xs text-secondary">
                  {server.ip}:{server.port}
                </dd>
              </div>
              <div className="min-w-0 rounded-lg bg-background/60 p-3">
                <dt className="text-xs text-muted">Издание</dt>
                <dd className="mt-1 font-medium text-foreground">{editionLabel}</dd>
              </div>
              <div className="min-w-0 rounded-lg bg-background/60 p-3">
                <dt className="text-xs text-muted">Создан</dt>
                <dd className="mt-1 text-foreground">{formatDateTime(server.createdAt)}</dd>
              </div>
            </dl>

            {server.status === "rejected" && (
              <Alert variant="error" title="Причина отклонения">
                {server.rejectReason ?? "Причина не указана."}
              </Alert>
            )}

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-foreground">Флаги сервера</legend>
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-4">
                <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={flags.featured}
                    disabled={busy}
                    onChange={(event) => setFlags(server, "featured", event.target.checked)}
                    className="size-5 accent-primary"
                  />
                  Рекомендуемый (вверху каталога)
                </label>
                <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={flags.verified}
                    disabled={busy}
                    onChange={(event) => setFlags(server, "verified", event.target.checked)}
                    className="size-5 accent-primary"
                  />
                  Проверенный
                </label>
              </div>
            </fieldset>

            <div className="flex flex-wrap gap-2">
              {server.status !== "approved" && (
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() => approve(server)}
                >
                  {busyKey === `${server.id}:approve` ? "Одобряем…" : "Одобрить"}
                </Button>
              )}
              {server.status !== "rejected" && (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  onClick={() => {
                    setRejectingId(rejectingId === server.id ? null : server.id);
                    setRejectReason("");
                    setRejectFieldError(null);
                    setRejectFormError(null);
                  }}
                >
                  {server.status === "approved" ? "Снять с публикации" : "Отклонить"}
                </Button>
              )}
              <Link
                href={`/admin/servers/${server.id}`}
                prefetch={false}
                className={buttonClasses({ variant: "secondary", size: "sm" })}
              >
                Редактировать
              </Link>
              <Button
                variant="danger"
                size="sm"
                disabled={busy}
                onClick={() => setDeletingId(deletingId === server.id ? null : server.id)}
              >
                {deletingId === server.id ? "Отмена" : "Удалить"}
              </Button>
            </div>

            {rejectingId === server.id && server.status !== "rejected" && (
              <form
                onSubmit={(event) => reject(event, server)}
                noValidate
                className="space-y-3 rounded-lg border border-border bg-background/60 p-4"
              >
                <h3 className="text-sm font-semibold text-foreground">
                  {server.status === "approved" ? "Снять сервер с публикации" : "Отклонить сервер"}
                </h3>
                {rejectFormError && <Alert variant="error">{rejectFormError}</Alert>}
                <Textarea
                  label="Причина отклонения"
                  name="reason"
                  rows={2}
                  required
                  value={rejectReason}
                  onChange={(event) => {
                    setRejectReason(event.target.value);
                    setRejectFieldError(null);
                  }}
                  error={rejectFieldError ?? undefined}
                  hint="Причина будет видна администратору в списке отклонённых серверов."
                  disabled={busyKey === `${server.id}:reject`}
                  maxLength={300}
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="submit"
                    variant="danger"
                    size="sm"
                    disabled={busyKey === `${server.id}:reject`}
                  >
                    {busyKey === `${server.id}:reject` ? "Отклоняем…" : "Подтвердить отклонение"}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={resetRejectForm} disabled={busy}>
                    Отмена
                  </Button>
                </div>
              </form>
            )}

            {deletingId === server.id && (
              <div className="space-y-3 rounded-lg border border-offline/40 bg-offline/10 p-4">
                <p className="text-sm text-foreground">
                  Удалить сервер «{server.name}» и всю его историю проверок, голосов и статистики?
                  Действие необратимо.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={busyKey === `${server.id}:delete`}
                    onClick={() => remove(server)}
                  >
                    {busyKey === `${server.id}:delete` ? "Удаляем…" : "Удалить навсегда"}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busyKey === `${server.id}:delete`}
                    onClick={() => setDeletingId(null)}
                  >
                    Отмена
                  </Button>
                </div>
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}
