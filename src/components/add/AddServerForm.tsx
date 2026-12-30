"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  ALLOWED_TAGS,
  EDITIONS,
  defaultPort,
  type ContactEmailMode,
  type Edition,
} from "@/lib/validation/server-schema";
import {
  INITIAL_ADD_SERVER_FORM,
  buildSubmissionPayload,
  parseSubmissionResponseError,
  toggleTag,
  type AddServerFormValues,
} from "@/lib/submissions/form";
import { Alert } from "@/components/ui/Alert";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";

const EDITION_LABELS: Record<Edition, string> = {
  java: "Java",
  bedrock: "Bedrock",
};

export function AddServerForm({ contactEmailMode }: { contactEmailMode: ContactEmailMode }) {
  const [values, setValues] = useState<AddServerFormValues>(INITIAL_ADD_SERVER_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  function clearFieldError(field: keyof AddServerFormValues) {
    setErrors((previous) => {
      if (!(field in previous)) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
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

    try {
      const response = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildSubmissionPayload(values, contactEmailMode)),
      });

      let data: unknown = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (response.ok) {
        setSubmitted(true);
        return;
      }

      const parsed = parseSubmissionResponseError(data);
      setErrors(parsed.fieldErrors);
      setFormError(parsed.formError);
    } catch {
      setFormError(
        "Не удалось связаться с сервером. Проверьте подключение и попробуйте ещё раз.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function resetForm() {
    setValues(INITIAL_ADD_SERVER_FORM);
    setErrors({});
    setFormError(null);
    setSubmitted(false);
  }

  if (submitted) {
    return (
      <Card className="space-y-5">
        <Alert variant="success" title="Заявка отправлена">
          Мы получили заявку на добавление сервера. Модератор проверит её и опубликует сервер
          в каталоге.
        </Alert>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link href="/" className={buttonClasses({ className: "w-full sm:w-auto" })}>
            Вернуться в каталог
          </Link>
          <Button variant="secondary" onClick={resetForm} className="w-full sm:w-auto">
            Отправить ещё одну заявку
          </Button>
        </div>
      </Card>
    );
  }

  const portPlaceholder = String(defaultPort(values.edition));

  return (
    <Card>
      <form onSubmit={handleSubmit} noValidate className="space-y-6">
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
              placeholder="Например, Мир Выживания"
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
              placeholder="mc.example.com"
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
              placeholder="Расскажите, что ждёт игроков на сервере"
              maxLength={500}
            />
          </div>

          <fieldset
            className="space-y-1.5 sm:col-span-2"
            aria-describedby={errors.tags ? "add-tags-error" : "add-tags-hint"}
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
              <p id="add-tags-error" role="alert" className="text-sm text-offline">
                {errors.tags}
              </p>
            ) : (
              <p id="add-tags-hint" className="text-xs text-muted">
                Выберите от 1 до 5 жанров.
              </p>
            )}
          </fieldset>

          {contactEmailMode !== "hidden" && (
            <div className="sm:col-span-2">
              <Input
                label={
                  contactEmailMode === "optional"
                    ? "Контактный email (необязательно)"
                    : "Контактный email"
                }
                name="contactEmail"
                type="email"
                required={contactEmailMode === "required"}
                value={values.contactEmail}
                onChange={(event) => updateField("contactEmail", event.target.value)}
                error={errors.contactEmail}
                hint={
                  contactEmailMode === "optional"
                    ? "Можно оставить пустым. Нужен только для связи по заявке, публично не показывается."
                    : "Нужен для связи по заявке. Публично не показывается."
                }
                placeholder="owner@example.com"
                autoComplete="email"
              />
            </div>
          )}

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
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button
            type="submit"
            size="lg"
            disabled={submitting}
            className="w-full sm:w-auto"
          >
            {submitting ? "Отправляем…" : "Отправить заявку"}
          </Button>
          <p className="text-xs text-muted">
            Заявка попадёт на модерацию. Сервер появится в каталоге после проверки.
          </p>
        </div>
      </form>
    </Card>
  );
}
