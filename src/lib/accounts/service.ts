import { createDurableRateLimiter } from "@/lib/rate-limit/durable";
import type { RateLimiter } from "@/lib/rate-limit/limiter";
import { hashPassword, verifyPassword } from "./password";
import { generateSessionToken, hashSessionToken, USER_SESSION_TTL_SECONDS } from "./session";
import type { AccountRepository, PublicUser } from "./types";
import { parseLoginInput, parsePasswordChangeInput, parseRegisterInput } from "./validation";

export interface AccountServiceDeps {
  repository: AccountRepository;
  registerLimiter?: RateLimiter;
  loginLimiter?: RateLimiter;
  passwordLimiter?: RateLimiter;
  now?: () => Date;
}

export const REGISTER_RATE_LIMIT = { limit: 5, windowMs: 60 * 60 * 1000 } as const;
export const LOGIN_RATE_LIMIT = { limit: 10, windowMs: 15 * 60 * 1000 } as const;
export const PASSWORD_RATE_LIMIT = { limit: 5, windowMs: 60 * 60 * 1000 } as const;

export const ACCOUNT_MESSAGES = {
  invalidInput: "Проверьте правильность заполнения полей",
  usernameTaken: "Юзернейм уже занят.",
  invalidCredentials: "Неверный юзернейм или пароль.",
  wrongCurrentPassword: "Неверный текущий пароль.",
  rateLimited: "Слишком много попыток. Попробуйте позже.",
  unavailable: "Не удалось выполнить действие. Попробуйте позже.",
  unauthorized: "Требуется вход в аккаунт.",
} as const;

const DUMMY_PASSWORD_HASH =
  "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==";

const defaultRegisterLimiter = createDurableRateLimiter(REGISTER_RATE_LIMIT, "account-register");
const defaultLoginLimiter = createDurableRateLimiter(LOGIN_RATE_LIMIT, "account-login");
const defaultPasswordLimiter = createDurableRateLimiter(PASSWORD_RATE_LIMIT, "account-password");

export type RegisterAccountResult =
  | { status: "success"; user: PublicUser; sessionToken: string; expiresAt: Date }
  | { status: "invalid_input"; error: string; errors: Record<string, string> }
  | { status: "username_taken"; error: string }
  | { status: "rate_limited"; error: string; retryAfterSeconds: number }
  | { status: "unavailable"; error: string };

export type LoginAccountResult =
  | { status: "success"; user: PublicUser; sessionToken: string; expiresAt: Date }
  | { status: "invalid_input"; error: string; errors: Record<string, string> }
  | { status: "invalid_credentials"; error: string }
  | { status: "rate_limited"; error: string; retryAfterSeconds: number }
  | { status: "unavailable"; error: string };

export type ChangePasswordResult =
  | { status: "success"; sessionToken: string; expiresAt: Date }
  | { status: "invalid_input"; error: string; errors: Record<string, string> }
  | { status: "rate_limited"; error: string; retryAfterSeconds: number }
  | { status: "unavailable"; error: string };

function resolveNow(deps: Pick<AccountServiceDeps, "now">): Date {
  return (deps.now ?? (() => new Date()))();
}

function rateLimited(retryAfterSeconds: number): {
  status: "rate_limited";
  error: string;
  retryAfterSeconds: number;
} {
  return { status: "rate_limited", error: ACCOUNT_MESSAGES.rateLimited, retryAfterSeconds };
}

function logFailure(action: string, error: unknown): void {
  console.error(`Account ${action} failed:`, error instanceof Error ? error.message : error);
}

function createSessionExpiry(now: Date): Date {
  return new Date(now.getTime() + USER_SESSION_TTL_SECONDS * 1000);
}

export async function registerAccount(
  input: unknown,
  deps: AccountServiceDeps,
  context: { ip: string },
): Promise<RegisterAccountResult> {
  const now = resolveNow(deps);
  const limit = await (deps.registerLimiter ?? defaultRegisterLimiter).check(context.ip, now);
  if (!limit.allowed) return rateLimited(limit.retryAfterSeconds);

  const parsed = parseRegisterInput(input);
  if (!parsed.success) {
    return { status: "invalid_input", error: ACCOUNT_MESSAGES.invalidInput, errors: parsed.errors };
  }

  try {
    const passwordHash = await hashPassword(parsed.data.password);
    const sessionToken = generateSessionToken();
    const expiresAt = createSessionExpiry(now);
    const created = await deps.repository.createUserWithSession({
      username: parsed.data.username,
      usernameKey: parsed.data.usernameKey,
      passwordHash,
      tokenHash: hashSessionToken(sessionToken),
      expiresAt,
    });
    if (created.outcome === "username_taken") {
      return { status: "username_taken", error: ACCOUNT_MESSAGES.usernameTaken };
    }

    return { status: "success", user: created.user, sessionToken, expiresAt };
  } catch (error) {
    logFailure("registration", error);
    return { status: "unavailable", error: ACCOUNT_MESSAGES.unavailable };
  }
}

export async function loginAccount(
  input: unknown,
  deps: AccountServiceDeps,
  context: { ip: string },
): Promise<LoginAccountResult> {
  const now = resolveNow(deps);
  const limit = await (deps.loginLimiter ?? defaultLoginLimiter).check(context.ip, now);
  if (!limit.allowed) return rateLimited(limit.retryAfterSeconds);

  const parsed = parseLoginInput(input);
  if (!parsed.success) {
    return { status: "invalid_input", error: ACCOUNT_MESSAGES.invalidInput, errors: parsed.errors };
  }

  try {
    const credentials = await deps.repository.findCredentialsByUsernameKey(
      parsed.data.usernameKey,
    );
    if (!credentials) {
      await verifyPassword(parsed.data.password, DUMMY_PASSWORD_HASH);
      return { status: "invalid_credentials", error: ACCOUNT_MESSAGES.invalidCredentials };
    }

    const valid = await verifyPassword(parsed.data.password, credentials.passwordHash);
    if (!valid) {
      return { status: "invalid_credentials", error: ACCOUNT_MESSAGES.invalidCredentials };
    }

    const sessionToken = generateSessionToken();
    const expiresAt = createSessionExpiry(now);
    await deps.repository.createSession(
      hashSessionToken(sessionToken),
      credentials.user.id,
      expiresAt,
    );
    try {
      await deps.repository.deleteExpiredSessions(now);
    } catch (error) {
      logFailure("expired session cleanup", error);
    }
    return { status: "success", user: credentials.user, sessionToken, expiresAt };
  } catch (error) {
    logFailure("login", error);
    return { status: "unavailable", error: ACCOUNT_MESSAGES.unavailable };
  }
}

export async function logoutAccount(
  sessionToken: string | null | undefined,
  deps: Pick<AccountServiceDeps, "repository">,
): Promise<void> {
  if (!sessionToken) return;
  await deps.repository.deleteSession(hashSessionToken(sessionToken));
}

export async function changeAccountPassword(
  userId: string,
  input: unknown,
  deps: AccountServiceDeps,
): Promise<ChangePasswordResult> {
  const now = resolveNow(deps);
  const limit = await (deps.passwordLimiter ?? defaultPasswordLimiter).check(userId, now);
  if (!limit.allowed) return rateLimited(limit.retryAfterSeconds);

  const parsed = parsePasswordChangeInput(input);
  if (!parsed.success) {
    return { status: "invalid_input", error: ACCOUNT_MESSAGES.invalidInput, errors: parsed.errors };
  }

  try {
    const credentials = await deps.repository.findCredentialsByUserId(userId);
    if (!credentials) {
      return { status: "unavailable", error: ACCOUNT_MESSAGES.unavailable };
    }

    const valid = await verifyPassword(parsed.data.currentPassword, credentials.passwordHash);
    if (!valid) {
      return {
        status: "invalid_input",
        error: ACCOUNT_MESSAGES.wrongCurrentPassword,
        errors: { currentPassword: ACCOUNT_MESSAGES.wrongCurrentPassword },
      };
    }

    const passwordHash = await hashPassword(parsed.data.newPassword);
    const sessionToken = generateSessionToken();
    const expiresAt = createSessionExpiry(now);
    const updated = await deps.repository.changePasswordWithSession({
      userId,
      passwordHash,
      tokenHash: hashSessionToken(sessionToken),
      expiresAt,
    });
    if (!updated) {
      return { status: "unavailable", error: ACCOUNT_MESSAGES.unavailable };
    }
    return { status: "success", sessionToken, expiresAt };
  } catch (error) {
    logFailure("password change", error);
    return { status: "unavailable", error: ACCOUNT_MESSAGES.unavailable };
  }
}

export async function resolveAccountSession(
  sessionToken: string | null | undefined,
  deps: Pick<AccountServiceDeps, "repository" | "now">,
): Promise<PublicUser | null> {
  if (!sessionToken) return null;
  return deps.repository.findUserBySessionTokenHash(
    hashSessionToken(sessionToken),
    resolveNow(deps),
  );
}
