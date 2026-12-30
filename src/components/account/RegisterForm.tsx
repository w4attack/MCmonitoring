"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";

type FieldErrors = { username?: string; password?: string };

function parseResponseError(data: unknown): { error: string | null; errors: FieldErrors } {
  if (!data || typeof data !== "object") return { error: null, errors: {} };
  const record = data as Record<string, unknown>;
  const error = typeof record.error === "string" ? record.error : null;
  const errors: FieldErrors = {};
  if (record.errors && typeof record.errors === "object" && !Array.isArray(record.errors)) {
    const raw = record.errors as Record<string, unknown>;
    if (typeof raw.username === "string") errors.username = raw.username;
    if (typeof raw.password === "string") errors.password = raw.password;
  }
  return { error, errors };
}

export function RegisterForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function clearFieldError(field: keyof FieldErrors) {
    setErrors((previous) => {
      if (!(field in previous)) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setErrors({});
    setFormError(null);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      let data: unknown = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (response.ok) {
        router.replace("/account");
        router.refresh();
        return;
      }

      const parsed = parseResponseError(data);
      setErrors(parsed.errors);
      if (Object.keys(parsed.errors).length === 0) {
        setFormError(parsed.error ?? "Не удалось создать аккаунт. Попробуйте позже.");
      }
    } catch {
      setFormError("Не удалось связаться с сервером. Проверьте подключение и попробуйте ещё раз.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="space-y-5">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError && <Alert variant="error">{formError}</Alert>}
        <Input
          id="register-username"
          name="username"
          label="Юзернейм"
          autoComplete="username"
          placeholder="Steve"
          value={username}
          onChange={(event) => {
            setUsername(event.target.value);
            clearFieldError("username");
          }}
          error={errors.username}
          hint="От 3 до 20 символов: латинские буквы, цифры и _"
          required
          disabled={submitting}
        />
        <Input
          id="register-password"
          name="password"
          type="password"
          label="Пароль"
          autoComplete="new-password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            clearFieldError("password");
          }}
          error={errors.password}
          hint="От 8 до 128 символов"
          required
          disabled={submitting}
        />
        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? "Регистрация…" : "Зарегистрироваться"}
        </Button>
      </form>
    </Card>
  );
}
