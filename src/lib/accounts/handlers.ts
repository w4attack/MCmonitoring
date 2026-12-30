import { NextResponse } from "next/server";
import { getClientIp } from "@/lib/http/client-ip";
import { readJsonBody, readJsonErrorResponse } from "@/lib/http/read-json";
import { createDurableRateLimiter } from "@/lib/rate-limit/durable";
import type { RateLimiter } from "@/lib/rate-limit/limiter";
import { createAdminClient } from "@/lib/supabase/admin";
import { createSupabaseAccountRepository } from "./repository";
import {
  ACCOUNT_MESSAGES,
  LOGIN_RATE_LIMIT,
  PASSWORD_RATE_LIMIT,
  REGISTER_RATE_LIMIT,
  changeAccountPassword,
  loginAccount,
  logoutAccount,
  registerAccount,
} from "./service";
import {
  USER_SESSION_COOKIE,
  clearUserSessionCookieOptions,
  userSessionCookieOptions,
} from "./session";
import type { AccountRepository, PublicUser } from "./types";

export interface AccountHandlerDeps {
  createRepository?: () => AccountRepository;
  registerLimiter?: RateLimiter;
  loginLimiter?: RateLimiter;
  passwordLimiter?: RateLimiter;
  now?: () => Date;
  getClientIp?: (headers: Headers) => string;
}

export interface ChangePasswordHandlerDeps extends AccountHandlerDeps {
  authenticate: () => Promise<PublicUser | null>;
}

export interface LogoutHandlerDeps {
  sessionToken: string | null | undefined;
  createRepository?: () => AccountRepository;
}

const defaultRegisterLimiter = createDurableRateLimiter(REGISTER_RATE_LIMIT, "account-register");
const defaultLoginLimiter = createDurableRateLimiter(LOGIN_RATE_LIMIT, "account-login");
const defaultPasswordLimiter = createDurableRateLimiter(PASSWORD_RATE_LIMIT, "account-password");

function defaultRepository(): AccountRepository {
  return createSupabaseAccountRepository(createAdminClient());
}

function jsonError(error: string, status: number, headers?: HeadersInit): NextResponse {
  return NextResponse.json({ error }, { status, headers });
}

type AccountErrorResult =
  | { status: "invalid_input"; error: string; errors: Record<string, string> }
  | { status: "username_taken"; error: string }
  | { status: "invalid_credentials"; error: string }
  | { status: "rate_limited"; error: string; retryAfterSeconds: number }
  | { status: "unavailable"; error: string };

function errorResponse(result: AccountErrorResult): NextResponse {
  switch (result.status) {
    case "invalid_input":
      return NextResponse.json(
        { error: result.error, errors: result.errors },
        { status: 400 },
      );
    case "username_taken":
      return jsonError(result.error, 409);
    case "invalid_credentials":
      return jsonError(result.error, 401);
    case "rate_limited":
      return jsonError(result.error, 429, {
        "Retry-After": String(result.retryAfterSeconds),
      });
    case "unavailable":
      return jsonError(result.error, 503);
  }
}

function logFailure(action: string, error: unknown): void {
  console.error(`Account ${action} failed:`, error instanceof Error ? error.message : error);
}

function setSessionCookie(
  response: NextResponse,
  sessionToken: string,
  expiresAt: Date,
  now: Date,
): NextResponse {
  response.cookies.set(
    USER_SESSION_COOKIE,
    sessionToken,
    userSessionCookieOptions(expiresAt.getTime(), now.getTime()),
  );
  return response;
}

export async function handleRegister(
  request: Request,
  deps: AccountHandlerDeps = {},
): Promise<Response> {
  const body = await readJsonBody(request);
  if (!body.ok) return readJsonErrorResponse(body.reason);

  const now = (deps.now ?? (() => new Date()))();
  let result;
  try {
    const repository = (deps.createRepository ?? defaultRepository)();
    result = await registerAccount(
      body.value,
      {
        repository,
        registerLimiter: deps.registerLimiter ?? defaultRegisterLimiter,
        now: () => now,
      },
      { ip: (deps.getClientIp ?? getClientIp)(request.headers) },
    );
  } catch (error) {
    logFailure("registration", error);
    return jsonError(ACCOUNT_MESSAGES.unavailable, 503);
  }

  if (result.status !== "success") return errorResponse(result);
  const response = NextResponse.json({ ok: true, user: result.user }, { status: 201 });
  return setSessionCookie(response, result.sessionToken, result.expiresAt, now);
}

export async function handleLogin(
  request: Request,
  deps: AccountHandlerDeps = {},
): Promise<Response> {
  const body = await readJsonBody(request);
  if (!body.ok) return readJsonErrorResponse(body.reason);

  const now = (deps.now ?? (() => new Date()))();
  let result;
  try {
    const repository = (deps.createRepository ?? defaultRepository)();
    result = await loginAccount(
      body.value,
      {
        repository,
        loginLimiter: deps.loginLimiter ?? defaultLoginLimiter,
        now: () => now,
      },
      { ip: (deps.getClientIp ?? getClientIp)(request.headers) },
    );
  } catch (error) {
    logFailure("login", error);
    return jsonError(ACCOUNT_MESSAGES.unavailable, 503);
  }

  if (result.status !== "success") return errorResponse(result);
  const response = NextResponse.json({ ok: true, user: result.user }, { status: 200 });
  return setSessionCookie(response, result.sessionToken, result.expiresAt, now);
}

export async function handleChangePassword(
  request: Request,
  deps: ChangePasswordHandlerDeps,
): Promise<Response> {
  let user: PublicUser | null;
  try {
    user = await deps.authenticate();
  } catch (error) {
    logFailure("password auth", error);
    return jsonError(ACCOUNT_MESSAGES.unavailable, 503);
  }
  if (!user) return jsonError(ACCOUNT_MESSAGES.unauthorized, 401);

  const body = await readJsonBody(request);
  if (!body.ok) return readJsonErrorResponse(body.reason);

  const now = (deps.now ?? (() => new Date()))();
  let result;
  try {
    const repository = (deps.createRepository ?? defaultRepository)();
    result = await changeAccountPassword(user.id, body.value, {
      repository,
      passwordLimiter: deps.passwordLimiter ?? defaultPasswordLimiter,
      now: () => now,
    });
  } catch (error) {
    logFailure("password change", error);
    return jsonError(ACCOUNT_MESSAGES.unavailable, 503);
  }

  if (result.status !== "success") return errorResponse(result);
  const response = NextResponse.json({ ok: true }, { status: 200 });
  return setSessionCookie(response, result.sessionToken, result.expiresAt, now);
}

export async function handleLogout(deps: LogoutHandlerDeps): Promise<Response> {
  if (deps.sessionToken) {
    try {
      const repository = (deps.createRepository ?? defaultRepository)();
      await logoutAccount(deps.sessionToken, { repository });
    } catch (error) {
      logFailure("logout", error);
    }
  }

  const response = NextResponse.json({ ok: true }, { status: 200 });
  response.cookies.set(USER_SESSION_COOKIE, "", clearUserSessionCookieOptions());
  return response;
}
