export const ADMIN_SESSION_COOKIE = "mc_admin_session";
export const ADMIN_LOGIN_PATH = "/admin/login";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function getAdminEmail(
  env: { ADMIN_EMAIL?: string } = { ADMIN_EMAIL: process.env.ADMIN_EMAIL },
): string | null {
  const value = env.ADMIN_EMAIL?.trim();
  if (!value) return null;
  return normalizeEmail(value);
}

export function isAdminEmail(
  email: string | null | undefined,
  adminEmail: string | null = getAdminEmail(),
): boolean {
  if (!email || !adminEmail) return false;
  return normalizeEmail(email) === normalizeEmail(adminEmail);
}

export function adminSessionCookieMaxAge(expiresAtEpochSeconds: number, nowMs = Date.now()): number {
  return Math.max(60, Math.ceil(expiresAtEpochSeconds - nowMs / 1000));
}

export function adminSessionCookieOptions(
  expiresAtEpochSeconds: number,
  nowMs = Date.now(),
  secure = process.env.NODE_ENV === "production",
) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure,
    path: "/",
    maxAge: adminSessionCookieMaxAge(expiresAtEpochSeconds, nowMs),
  };
}

export function adminClearSessionCookieOptions(secure = process.env.NODE_ENV === "production") {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure,
    path: "/",
    maxAge: 0,
  };
}
