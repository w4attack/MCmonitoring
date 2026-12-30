"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

type FieldErrors = { currentPassword?: string; newPassword?: string };

function parseResponseError(data: unknown): { error: string | null; errors: FieldErrors } {
  if (!data || typeof data !== "object") return { error: null, errors: {} };
  const record = data as Record<string, unknown>;
  const error = typeof record.error === "string" ? record.error : null;
  const errors: FieldErrors = {};
  if (record.errors && typeof record.errors === "object" && !Array.isArray(record.errors)) {
    const raw = record.errors as Record<string, unknown>;
    if (typeof raw.currentPassword === "string") errors.currentPassword = raw.currentPassword;
    if (typeof raw.newPassword === "string") errors.newPassword = raw.newPassword;
  }
  return { error, errors };
}

export function PasswordChangeForm() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function clearFieldError(field: keyof FieldErrors) {
    setErrors((previous) => {
      if (!(field in previous)) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
    setFormError(null);
    setSaved(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setErrors({});
    setFormError(null);
    setSaved(false);

    try {
      const response = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      let data: unknown = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (response.status === 401) {
        router.replace("/login");
        router.refresh();
        return;
      }

      if (response.ok) {
        setCurrentPassword("");
        setNewPassword("");
        setSaved(true);
        return;
      }

      const parsed = parseResponseError(data);
      setErrors(parsed.errors);
      if (Object.keys(parsed.errors).length === 0) {
        setFormError(parsed.error ?? "Не удалось сменить пароль. Попробуйте позже.");
      }
    } catch {
      setFormError("Не удалось связаться с сервером. Проверьте подключение и попробуйте ещё раз.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {saved && <Alert variant="success">Пароль изменён. Другие устройства вышли из аккаунта.</Alert>}
      {formError && <Alert variant="error">{formError}</Alert>}
      <Input
        id="account-current-password"
        name="currentPassword"
        type="password"
        label="Текущий пароль"
        autoComplete="current-password"
        value={currentPassword}
        onChange={(event) => {
          setCurrentPassword(event.target.value);
          clearFieldError("currentPassword");
        }}
        error={errors.currentPassword}
        required
        disabled={submitting}
      />
      <Input
        id="account-new-password"
        name="newPassword"
        type="password"
        label="Новый пароль"
        autoComplete="new-password"
        value={newPassword}
        onChange={(event) => {
          setNewPassword(event.target.value);
          clearFieldError("newPassword");
        }}
        error={errors.newPassword}
        hint="От 8 до 128 символов"
        required
        disabled={submitting}
      />
      <Button type="submit" disabled={submitting}>
        {submitting ? "Сохраняем…" : "Сменить пароль"}
      </Button>
    </form>
  );
}
