"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  type AdminApiKeyRecord,
} from "@/lib/admin-api-keys";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";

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

function formatDay(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  return `${match[3]}.${match[2]}.${match[1]}`;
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

interface CreatedKey {
  rawKey: string;
  label: string;
}

export function ApiKeysManager({ initialKeys }: { initialKeys: AdminApiKeyRecord[] }) {
  const router = useRouter();
  const [keys, setKeys] = useState(initialKeys);
  const [label, setLabel] = useState("");
  const [labelError, setLabelError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ variant: "success" | "error"; message: string } | null>(
    null,
  );
  const [creating, setCreating] = useState(false);
  const [createdKey, setCreatedKey] = useState<CreatedKey | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmingRevokeId, setConfirmingRevokeId] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  async function createKey(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (creating) return;

    if (!label.trim()) {
      setLabelError("Введите название ключа");
      setFormError(null);
      return;
    }

    setCreating(true);
    setLabelError(null);
    setFormError(null);
    setNotice(null);

    try {
      const response = await fetch("/api/admin/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label }),
      });
      const data = await parseJson(response);
      const parsed = parseErrors(data);

      if (!response.ok) {
        setLabelError(parsed.errors.label ?? null);
        setFormError(parsed.error ?? "Не удалось создать API-ключ. Попробуйте позже.");
        return;
      }

      const record =
        data && typeof data === "object" ? (data as Record<string, unknown>) : null;
      const key =
        record?.key && typeof record.key === "object"
          ? (record.key as AdminApiKeyRecord)
          : null;
      const rawKey = typeof record?.rawKey === "string" ? record.rawKey : null;
      if (!key || typeof key.id !== "string" || typeof key.label !== "string" || !rawKey) {
        setFormError("Не удалось создать API-ключ. Попробуйте позже.");
        return;
      }

      setKeys((previous) => [key, ...previous.filter((item) => item.id !== key.id)]);
      setCreatedKey({ rawKey, label: key.label });
      setCopied(false);
      setLabel("");
      setLabelError(null);
      router.refresh();
    } catch {
      setFormError("Не удалось связаться с сервером. Проверьте подключение и попробуйте ещё раз.");
    } finally {
      setCreating(false);
    }
  }

  async function copyCreatedKey() {
    if (!createdKey) return;
    try {
      await navigator.clipboard.writeText(createdKey.rawKey);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  async function revokeKey(key: AdminApiKeyRecord) {
    setRevokingId(key.id);
    setNotice(null);
    try {
      const response = await fetch(`/api/admin/api-keys/${key.id}/revoke`, {
        method: "POST",
      });
      const data = await parseJson(response);
      if (!response.ok) {
        const parsed = parseErrors(data);
        setNotice({
          variant: "error",
          message: parsed.error ?? "Не удалось отозвать API-ключ. Попробуйте позже.",
        });
        return;
      }
      const revokedAt =
        data && typeof data === "object" && typeof (data as { revokedAt?: unknown }).revokedAt === "string"
          ? (data as { revokedAt: string }).revokedAt
          : new Date().toISOString();
      setKeys((previous) =>
        previous.map((item) => (item.id === key.id ? { ...item, revokedAt } : item)),
      );
      setConfirmingRevokeId(null);
      setNotice({ variant: "success", message: `Ключ «${key.label}» отозван.` });
      router.refresh();
    } catch {
      setNotice({
        variant: "error",
        message: "Не удалось связаться с сервером. Проверьте подключение и попробуйте ещё раз.",
      });
    } finally {
      setRevokingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {createdKey && (
        <Alert variant="success" title="Ключ создан">
          <div className="space-y-2">
            <p>
              Ключ «{createdKey.label}» готов. Скопируйте его сейчас — после обновления или
              закрытия страницы значение больше не будет показано.
            </p>
            <code
              data-testid="created-api-key-value"
              className="block break-all rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm text-foreground"
            >
              {createdKey.rawKey}
            </code>
            <Button variant="secondary" size="sm" onClick={copyCreatedKey}>
              {copied ? "Ключ скопирован" : "Скопировать ключ"}
            </Button>
          </div>
        </Alert>
      )}

      {notice && (
        <Alert variant={notice.variant === "error" ? "error" : "success"}>
          {notice.message}
        </Alert>
      )}

      <Card className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-foreground">Новый ключ</h2>
          <p className="text-sm text-muted">
            Ключ нужен лаунчеру или сайту для запросов к публичному API. Название помогает
            отличать ключи друг от друга.
          </p>
        </div>

        {formError && (
          <Alert variant="error" title="Ключ не создан">
            {formError}
          </Alert>
        )}

        <form onSubmit={createKey} className="space-y-4" noValidate>
          <Input
            id="api-key-label"
            name="label"
            label="Название ключа"
            value={label}
            onChange={(event) => {
              setLabel(event.target.value);
              setLabelError(null);
              setFormError(null);
            }}
            error={labelError ?? undefined}
            placeholder="Например, «Лаунчер друзей»"
            maxLength={100}
            autoComplete="off"
            required
          />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button type="submit" disabled={creating} className="w-full sm:w-auto">
              {creating ? "Создаём…" : "Создать ключ"}
            </Button>
            <p className="text-xs text-muted">
              Значение ключа показывается один раз — сразу после создания.
            </p>
          </div>
        </form>
      </Card>

      <section className="space-y-3" aria-labelledby="api-keys-list-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="api-keys-list-heading" className="text-xl font-semibold text-foreground">
            API-ключи
          </h2>
          <p className="text-sm text-muted">Всего ключей: {keys.length}</p>
        </div>

        {keys.length === 0 ? (
          <EmptyState
            title="API-ключей пока нет"
            description="Создайте первый ключ, чтобы лаунчеры могли обращаться к публичному API."
          />
        ) : (
          <div className="space-y-3">
            {keys.map((key) => {
              const isActive = key.revokedAt === null;
              const isConfirming = confirmingRevokeId === key.id;
              const isRevoking = revokingId === key.id;
              return (
                <Card key={key.id} data-api-key-id={key.id} className="space-y-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="break-words text-base font-semibold text-foreground">
                          {key.label}
                        </h3>
                        <Badge variant={isActive ? "success" : "offline"}>
                          {isActive ? "Активен" : "Отозван"}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted">
                        Префикс:{" "}
                        <code className="rounded bg-background px-1.5 py-0.5 font-mono text-xs text-foreground">
                          {key.keyPrefix}…
                        </code>
                      </p>
                      <p className="text-xs text-muted">
                        Создан: {formatDateTime(key.createdAt)}
                        {key.revokedAt && <> · Отозван: {formatDateTime(key.revokedAt)}</>}
                      </p>
                    </div>
                    {isActive && !isConfirming && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setConfirmingRevokeId(key.id);
                          setNotice(null);
                        }}
                        disabled={isRevoking}
                        className="w-full sm:w-auto"
                      >
                        Отозвать ключ
                      </Button>
                    )}
                  </div>

                  {isConfirming && (
                    <div className="space-y-3 rounded-lg border border-offline/40 bg-offline/10 p-3">
                      <p className="text-sm text-foreground">
                        Отозвать ключ «{key.label}»? Лаунчеры с этим ключом потеряют доступ к API.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => revokeKey(key)}
                          disabled={isRevoking}
                        >
                          {isRevoking ? "Отзываем…" : "Подтвердить отзыв"}
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setConfirmingRevokeId(null)}
                          disabled={isRevoking}
                        >
                          Отмена
                        </Button>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2 border-t border-border pt-3">
                    <p className="text-sm text-foreground">
                      Всего запросов:{" "}
                      <span className="font-semibold">{key.totalRequests}</span>
                    </p>
                    {key.dailyUsage.length === 0 ? (
                      <p className="text-sm text-muted">Запросов пока нет.</p>
                    ) : (
                      <div className="space-y-1">
                        <p className="text-xs font-medium text-muted">По дням (UTC)</p>
                        <ul className="divide-y divide-border rounded-lg border border-border bg-background/60 text-sm">
                          {key.dailyUsage.map((item) => (
                            <li
                              key={item.day}
                              className="flex items-center justify-between gap-3 px-3 py-2"
                            >
                              <span className="text-muted">{formatDay(item.day)}</span>
                              <span className="font-medium text-foreground">{item.requests}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
