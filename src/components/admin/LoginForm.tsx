"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import type { LoginFieldErrors } from "@/lib/auth/validation";

function parseLoginError(data: unknown): { error: string | null; errors: LoginFieldErrors } {
  if (!data || typeof data !== "object") return { error: null, errors: {} };
  const record = data as Record<string, unknown>;
  const error = typeof record.error === "string" ? record.error : null;
  const errors: LoginFieldErrors = {};
  if (record.errors && typeof record.errors === "object") {
    const raw = record.errors as Record<string, unknown>;
    if (typeof raw.email === "string") errors.email = raw.email;
    if (typeof raw.password === "string") errors.password = raw.password;
  }
  return { error, errors };
}

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<LoginFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function clearFieldError(field: keyof LoginFieldErrors) {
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
      const response = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      let data: unknown = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (response.ok) {
        router.replace("/admin");
        router.refresh();
        return;
      }

      const parsed = parseLoginError(data);
      setErrors(parsed.errors);
      setFormError(parsed.error ?? "Не удалось войти. Попробуйте ещё раз позже.");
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
          id="admin-email"
          name="email"
          type="email"
          label="Email"
          autoComplete="username"
          placeholder="admin@example.com"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            clearFieldError("email");
          }}
          error={errors.email}
          required
          disabled={submitting}
        />
        <Input
          id="admin-password"
          name="password"
          type="password"
          label="Пароль"
          autoComplete="current-password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            clearFieldError("password");
          }}
          error={errors.password}
          required
          disabled={submitting}
        />
        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? "Вход…" : "Войти"}
        </Button>
      </form>
    </Card>
  );
}
