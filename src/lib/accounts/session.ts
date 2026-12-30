import { createHash, randomBytes } from "node:crypto";

export const USER_SESSION_COOKIE = "mc_user_session";
export const USER_SESSION_TTL_SECONDS = 2592000;

const TOKEN_BYTES = 32;

export function generateSessionToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function userSessionCookieOptions(
  expiresAtMs: number,
  nowMs = Date.now(),
  secure = process.env.NODE_ENV === "production",
) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure,
    path: "/",
    maxAge: Math.max(60, Math.ceil((expiresAtMs - nowMs) / 1000)),
  };
}

export function clearUserSessionCookieOptions(secure = process.env.NODE_ENV === "production") {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure,
    path: "/",
    maxAge: 0,
  };
}
