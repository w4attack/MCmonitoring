"use client";

import { useState, type FormEvent } from "react";
import {
  SUBMISSION_CONTACT_OPTIONS,
  isSubmissionContactMode,
  type SubmissionContactMode,
} from "@/lib/settings/submission-contact";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

function errorFromResponse(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const record = data as Record<string, unknown>;
  return typeof record.error === "string" ? record.error : null;
}

export function SubmissionContactSettingsForm({
  initialMode,
}: {
  initialMode: SubmissionContactMode;
}) {
  const [mode, setMode] = useState<SubmissionContactMode>(initialMode);
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function selectMode(next: SubmissionContactMode) {
    setMode(next);
    setFormError(null);
    setSaved(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setFormError(null);
    setSaved(false);

    try {
      const response = await fetch("/api/admin/settings/submission-contact", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      let data: unknown = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (!response.ok) {
        setFormError(
          errorFromResponse(data) ?? "Не удалось сохранить настройки. Попробуйте ещё раз.",
        );
        return;
      }

      const savedMode =
        data && typeof data === "object" && "mode" in data
          ? (data as { mode?: unknown }).mode
          : null;
      if (isSubmissionContactMode(savedMode)) {
        setMode(savedMode);
      }
      setSaved(true);
    } catch {
      setFormError("Не удалось сохранить настройки. Проверьте соединение и попробуйте ещё раз.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {formError && (
        <Alert variant="error" title="Настройки не сохранены">
          {formError}
        </Alert>
      )}
      {saved && (
        <Alert variant="success" title="Настройки сохранены">
          Правила для поля почты в заявках обновлены.
        </Alert>
      )}

      <Card className="space-y-5">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-foreground">Почта в заявках</h2>
          <p className="text-sm text-muted">
            Как поле контактной почты показывается зарегистрированным пользователям при отправке
            заявки. Гостям почта всегда обязательна.
          </p>
        </div>

        <fieldset className="space-y-3">
          <legend className="sr-only">Поведение поля почты в заявках</legend>
          <div className="space-y-3">
            {SUBMISSION_CONTACT_OPTIONS.map((option) => (
              <label
                key={option.mode}
                className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-border bg-background px-3 py-3 transition-colors hover:border-secondary/70"
              >
                <input
                  type="radio"
                  name="submissionContactMode"
                  value={option.mode}
                  checked={mode === option.mode}
                  onChange={() => selectMode(option.mode)}
                  className="mt-0.5 size-5 accent-primary"
                />
                <span className="space-y-0.5">
                  <span className="block text-sm font-medium text-foreground">
                    {option.label}
                  </span>
                  <span className="block text-xs text-muted">{option.description}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button type="submit" size="lg" disabled={submitting} className="w-full sm:w-auto">
          {submitting ? "Сохраняем…" : "Сохранить настройки"}
        </Button>
        <p className="text-xs text-muted">Изменения вступают в силу сразу после сохранения.</p>
      </div>
    </form>
  );
}
