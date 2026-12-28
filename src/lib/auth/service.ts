import { getAdminEmail, isAdminEmail, normalizeEmail } from "./config";
import type { AdminAuthApi } from "./types";
import { parseLoginInput, type LoginFieldErrors } from "./validation";

export type AdminLoginErrorStatus =
  | "invalid_input"
  | "invalid_credentials"
  | "forbidden"
  | "rate_limited"
  | "unavailable";

export type AdminLoginResult =
  | { status: "success"; accessToken: string; expiresAt: number; email: string; userId: string }
  | { status: "invalid_input"; error: string; errors: LoginFieldErrors }
  | { status: Exclude<AdminLoginErrorStatus, "invalid_input">; error: string };

export type AdminSessionState =
  | { status: "authenticated"; email: string; userId: string }
  | { status: "unauthenticated" }
  | { status: "expired" }
  | { status: "forbidden" }
  | { status: "unavailable" };

export type AdminApiAuthResult =
  | { ok: true; email: string; userId: string }
  | { ok: false; status: 401 | 403 | 503; error: string };

export function toAdminApiAuth(state: AdminSessionState): AdminApiAuthResult {
  if (state.status === "authenticated") {
    return { ok: true, email: state.email, userId: state.userId };
  }
  if (state.status === "forbidden") {
    return { ok: false, status: 403, error: "Доступ запрещён." };
  }
  if (state.status === "unavailable") {
    return {
      ok: false,
      status: 503,
      error: "Не удалось проверить сессию администратора.",
    };
  }
  return { ok: false, status: 401, error: "Требуется вход администратора." };
}

const MESSAGES = {
  invalidInput: "Проверьте правильность заполнения полей",
  invalidCredentials: "Неверный email или пароль.",
  forbidden: "Доступ запрещён: этот email не входит в список администраторов.",
  rateLimited: "Слишком много попыток входа. Попробуйте позже.",
  unavailable: "Не удалось войти. Попробуйте ещё раз позже.",
} as const;

export function adminLoginErrorStatus(status: AdminLoginErrorStatus): number {
  switch (status) {
    case "invalid_input":
      return 400;
    case "invalid_credentials":
      return 401;
    case "forbidden":
      return 403;
    case "rate_limited":
      return 429;
    case "unavailable":
      return 503;
  }
}

function resolveAllowlist(adminEmail: string | null | undefined): string | null {
  return adminEmail !== undefined ? adminEmail : getAdminEmail();
}

export async function authenticateAdmin(
  input: unknown,
  deps: { api: AdminAuthApi; adminEmail?: string | null },
): Promise<AdminLoginResult> {
  const parsed = parseLoginInput(input);
  if (!parsed.ok) {
    return { status: "invalid_input", error: MESSAGES.invalidInput, errors: parsed.errors };
  }

  let outcome;
  try {
    outcome = await deps.api.signInWithPassword(parsed.data.email, parsed.data.password);
  } catch {
    return { status: "unavailable", error: MESSAGES.unavailable };
  }

  if (!outcome.ok) {
    if (outcome.code === "rate_limited") {
      return { status: "rate_limited", error: MESSAGES.rateLimited };
    }
    if (outcome.code === "unavailable") {
      return { status: "unavailable", error: MESSAGES.unavailable };
    }
    return { status: "invalid_credentials", error: MESSAGES.invalidCredentials };
  }

  const { session } = outcome;
  const allowlist = resolveAllowlist(deps.adminEmail);
  const email = session.user.email;
  if (!email || !isAdminEmail(email, allowlist)) {
    try {
      await deps.api.revokeSession(session.accessToken);
    } catch {
      return { status: "forbidden", error: MESSAGES.forbidden };
    }
    return { status: "forbidden", error: MESSAGES.forbidden };
  }

  return {
    status: "success",
    accessToken: session.accessToken,
    expiresAt: session.expiresAt,
    email: normalizeEmail(email),
    userId: session.user.id,
  };
}

export async function resolveAdminSession(
  accessToken: string | null | undefined,
  deps: { api: AdminAuthApi; adminEmail?: string | null },
): Promise<AdminSessionState> {
  if (!accessToken) return { status: "unauthenticated" };

  let outcome;
  try {
    outcome = await deps.api.getUser(accessToken);
  } catch {
    return { status: "unavailable" };
  }

  if (!outcome.ok) {
    return { status: outcome.code === "invalid_token" ? "expired" : "unavailable" };
  }

  const allowlist = resolveAllowlist(deps.adminEmail);
  const email = outcome.user.email;
  if (!email || !isAdminEmail(email, allowlist)) {
    return { status: "forbidden" };
  }

  return {
    status: "authenticated",
    email: normalizeEmail(email),
    userId: outcome.user.id,
  };
}
