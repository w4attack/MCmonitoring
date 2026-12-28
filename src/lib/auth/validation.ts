import { z } from "zod";
import { normalizeEmail } from "./config";

export interface LoginFieldErrors {
  email?: string;
  password?: string;
}

export type ParseLoginInputResult =
  | { ok: true; data: { email: string; password: string } }
  | { ok: false; errors: LoginFieldErrors };

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

const loginSchema = z.object({
  email: z
    .string({ error: "Введите email" })
    .trim()
    .min(1, "Введите email")
    .refine(isValidEmail, "Введите корректный email"),
  password: z.string({ error: "Введите пароль" }).min(1, "Введите пароль"),
});

export function parseLoginInput(input: unknown): ParseLoginInputResult {
  const result = loginSchema.safeParse(input);
  if (result.success) {
    return {
      ok: true,
      data: { email: normalizeEmail(result.data.email), password: result.data.password },
    };
  }

  const errors: LoginFieldErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (field === "email" && !errors.email) errors.email = issue.message;
    if (field === "password" && !errors.password) errors.password = issue.message;
  }
  if (!errors.email && !errors.password) {
    errors.email = "Введите email";
    errors.password = "Введите пароль";
  }
  return { ok: false, errors };
}
