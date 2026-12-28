import { ADMIN_LOGIN_PATH } from "./config";

export type AdminRedirectDecision = { type: "next" } | { type: "redirect"; location: string };

function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export function decideAdminRedirect(pathname: string, hasSessionCookie: boolean): AdminRedirectDecision {
  if (!isAdminPath(pathname)) return { type: "next" };
  if (pathname === ADMIN_LOGIN_PATH) return { type: "next" };
  if (hasSessionCookie) return { type: "next" };
  return { type: "redirect", location: ADMIN_LOGIN_PATH };
}
