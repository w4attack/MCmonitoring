"use client";

import { useState, type FormEvent } from "react";
import {
  DISPLAY_METRIC_OPTIONS,
  type DisplayMetrics,
} from "@/lib/settings/display-metrics";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

function parseResponse(data: unknown): { error: string | null; errors: Record<string, string> } {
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

export function DisplaySettingsForm({ initialMetrics }: { initialMetrics: DisplayMetrics }) {
  const [metrics, setMetrics] = useState<DisplayMetrics>(initialMetrics);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function toggle(key: keyof DisplayMetrics, checked: boolean) {
    setMetrics((previous) => ({ ...previous, [key]: checked }));
    setFieldErrors((previous) => {
      if (!(key in previous)) return previous;
      const next = { ...previous };
      delete next[key];
      return next;
    });
    setFormError(null);
    setSaved(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setFieldErrors({});
    setFormError(null);
    setSaved(false);

    try {
      const response = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(metrics),
      });
      let data: unknown = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (!response.ok) {
        const parsed = parseResponse(data);
        setFieldErrors(parsed.errors);
        setFormError(parsed.error ?? "Не удалось сохранить настройки. Попробуйте ещё раз.");
        return;
      }

      const parsed = parseResponse(data);
      const savedMetrics =
        data && typeof data === "object" && "metrics" in data
          ? (data as { metrics?: unknown }).metrics
          : null;
      if (savedMetrics && typeof savedMetrics === "object") {
        setMetrics(savedMetrics as DisplayMetrics);
      }
      setSaved(true);
      if (parsed.error) setFormError(parsed.error);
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
          Изменения уже применяются в каталоге и на страницах серверов.
        </Alert>
      )}

      <Card className="space-y-5">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-foreground">Показатели на сайте</h2>
          <p className="text-sm text-muted">
            Снимите галочку, чтобы скрыть показатель от посетителей. Данные мониторинга при этом
            продолжают собираться.
          </p>
        </div>

        <fieldset className="space-y-3">
          <legend className="sr-only">Видимость показателей</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {DISPLAY_METRIC_OPTIONS.map((option) => {
              const error = fieldErrors[option.key];
              return (
                <div key={option.key} className="space-y-1">
                  <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-border bg-background px-3 py-3 transition-colors hover:border-secondary/70">
                    <input
                      type="checkbox"
                      name={option.key}
                      checked={metrics[option.key]}
                      onChange={(event) => toggle(option.key, event.target.checked)}
                      aria-describedby={error ? `settings-${option.key}-error` : undefined}
                      aria-invalid={error ? true : undefined}
                      className="mt-0.5 size-5 accent-primary"
                    />
                    <span className="space-y-0.5">
                      <span className="block text-sm font-medium text-foreground">
                        {option.label}
                      </span>
                      <span className="block text-xs text-muted">{option.description}</span>
                    </span>
                  </label>
                  {error && (
                    <p
                      id={`settings-${option.key}-error`}
                      role="alert"
                      className="text-sm text-offline"
                    >
                      {error}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button type="submit" size="lg" disabled={submitting} className="w-full sm:w-auto">
          {submitting ? "Сохраняем…" : "Сохранить настройки"}
        </Button>
        <p className="text-xs text-muted">
          Изменения вступают в силу сразу после сохранения.
        </p>
      </div>
    </form>
  );
}
