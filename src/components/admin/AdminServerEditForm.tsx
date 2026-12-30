"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  ALLOWED_TAGS,
  EDITIONS,
  defaultPort,
  type Edition,
} from "@/lib/validation/server-schema";
import { toggleTag, type AddServerFormValues } from "@/lib/submissions/form";
import type { AdminServerDetail } from "@/lib/admin-servers";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";

const EDITION_LABELS: Record<Edition, string> = {
  java: "Java",
  bedrock: "Bedrock",
};

function parseResponseError(data: unknown): { error: string | null; errors: Record<string, string> } {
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

export function AdminServerEditForm({ server }: { server: AdminServerDetail }) {
  const router = useRouter();
  const [values, setValues] = useState<AddServerFormValues>({
    name: server.name,
    edition: server.edition,
    ip: server.ip,
    port: String(server.port),
    description: server.description,
    tags: [...server.tags],
    contactEmail: server.contactEmail ?? "",
    websiteUrl: server.websiteUrl ?? "",
    discordUrl: server.discordUrl ?? "",
  });
  const [featured, setFeatured] = useState(server.featured);
  const [verified, setVerified] = useState(server.verified);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function clearFieldError(field: keyof AddServerFormValues) {
    setErrors((previous) => {
      if (!(field in previous)) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
    setFormError(null);
    setSaved(false);
  }

  function updateField<K extends keyof AddServerFormValues>(
    field: K,
    value: AddServerFormValues[K],
  ) {
    setValues((previous) => ({ ...previous, [field]: value }));
    clearFieldError(field);
  }

  function handleTagToggle(tag: string) {
    setValues((previous) => ({ ...previous, tags: toggleTag(previous.tags, tag) }));
    clearFieldError("tags");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setErrors({});
    setFormError(null);
    setSaved(false);

    try {
      const response = await fetch(`/api/admin/servers/${server.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, featured, verified }),
      });
      let data: unknown = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (response.ok) {
        setSaved(true);
        router.refresh();
        return;
      }

      const parsed = parseResponseError(data);
      setErrors(parsed.errors);
      if (Object.keys(parsed.errors).length === 0) {
        setFormError(parsed.error ?? "Не удалось сохранить изменения. Попробуйте позже.");
      }
    } catch {
      setFormError(
        "Не удалось связаться с сервером. Проверьте подключение и попробуйте ещё раз.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const portPlaceholder = String(defaultPort(values.edition));

  return (
    <Card>
      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {saved && <Alert variant="success">Изменения сохранены.</Alert>}
        {formError && <Alert variant="error">{formError}</Alert>}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Input
              label="Название сервера"
              name="name"
              required
              value={values.name}
              onChange={(event) => updateField("name", event.target.value)}
              error={errors.name}
              hint="От 2 до 40 символов"
              autoComplete="off"
              maxLength={40}
            />
          </div>

          <div className="sm:col-span-2">
            <Input
              label="IP или домен"
              name="ip"
              required
              value={values.ip}
              onChange={(event) => updateField("ip", event.target.value)}
              error={errors.ip}
              hint="Без http:// и пробелов. Поддерживаются IPv4, IPv6 и домены."
              autoComplete="off"
              spellCheck={false}
            />
          </div>

          <Select
            label="Издание"
            name="edition"
            required
            value={values.edition}
            onChange={(event) => updateField("edition", event.target.value as Edition)}
            error={errors.edition}
          >
            {EDITIONS.map((edition) => (
              <option key={edition} value={edition}>
                {EDITION_LABELS[edition]}
              </option>
            ))}
          </Select>

          <Input
            label="Порт"
            name="port"
            inputMode="numeric"
            value={values.port}
            onChange={(event) => updateField("port", event.target.value)}
            error={errors.port}
            hint={`По умолчанию: ${portPlaceholder}`}
            placeholder={portPlaceholder}
            autoComplete="off"
          />

          <div className="sm:col-span-2">
            <Textarea
              label="Описание"
              name="description"
              required
              rows={5}
              value={values.description}
              onChange={(event) => updateField("description", event.target.value)}
              error={errors.description}
              hint="От 10 до 500 символов"
              maxLength={500}
            />
          </div>

          <fieldset
            className="space-y-1.5 sm:col-span-2"
            aria-describedby={errors.tags ? "admin-edit-tags-error" : "admin-edit-tags-hint"}
          >
            <legend className="text-sm font-medium text-foreground">
              Жанры
              <span className="ml-0.5 text-offline" aria-hidden="true">
                *
              </span>
            </legend>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {ALLOWED_TAGS.map((tag) => (
                <label
                  key={tag}
                  className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground transition-colors hover:border-secondary/70"
                >
                  <input
                    type="checkbox"
                    name="tags"
                    value={tag}
                    checked={values.tags.includes(tag)}
                    onChange={() => handleTagToggle(tag)}
                    className="size-5 accent-primary"
                  />
                  {tag}
                </label>
              ))}
            </div>
            {errors.tags ? (
              <p id="admin-edit-tags-error" role="alert" className="text-sm text-offline">
                {errors.tags}
              </p>
            ) : (
              <p id="admin-edit-tags-hint" className="text-xs text-muted">
                Выберите от 1 до 5 жанров.
              </p>
            )}
          </fieldset>

          <div className="sm:col-span-2">
            <Input
              label="Контактный email (необязательно)"
              name="contactEmail"
              type="email"
              value={values.contactEmail}
              onChange={(event) => updateField("contactEmail", event.target.value)}
              error={errors.contactEmail}
              hint="Можно оставить пустым. Нужен для связи по заявке, публично не показывается."
              autoComplete="email"
            />
          </div>

          <Input
            label="Сайт (необязательно)"
            name="websiteUrl"
            type="url"
            value={values.websiteUrl}
            onChange={(event) => updateField("websiteUrl", event.target.value)}
            error={errors.websiteUrl}
            hint="Только http:// или https://"
            placeholder="https://example.com"
            autoComplete="url"
          />

          <Input
            label="Discord (необязательно)"
            name="discordUrl"
            type="url"
            value={values.discordUrl}
            onChange={(event) => updateField("discordUrl", event.target.value)}
            error={errors.discordUrl}
            hint="Только http:// или https://"
            placeholder="https://discord.gg/..."
            autoComplete="url"
          />

          <fieldset className="space-y-2 sm:col-span-2">
            <legend className="text-sm font-medium text-foreground">Флаги сервера</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  name="featured"
                  checked={featured}
                  onChange={(event) => {
                    setFeatured(event.target.checked);
                    setSaved(false);
                  }}
                  className="size-5 accent-primary"
                />
                Рекомендуемый (вверху каталога)
              </label>
              <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  name="verified"
                  checked={verified}
                  onChange={(event) => {
                    setVerified(event.target.checked);
                    setSaved(false);
                  }}
                  className="size-5 accent-primary"
                />
                Проверенный
              </label>
            </div>
            {errors.featured && (
              <p role="alert" className="text-sm text-offline">
                {errors.featured}
              </p>
            )}
            {errors.verified && (
              <p role="alert" className="text-sm text-offline">
                {errors.verified}
              </p>
            )}
          </fieldset>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button type="submit" size="lg" disabled={submitting} className="w-full sm:w-auto">
            {submitting ? "Сохраняем…" : "Сохранить изменения"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
