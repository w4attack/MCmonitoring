import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";
import { ADMIN_LOGIN_PATH, ADMIN_SESSION_COOKIE } from "@/lib/auth/config";
import { decideAdminRedirect } from "@/lib/auth/redirect";

function request(path: string, token?: string): NextRequest {
  return new NextRequest(`http://localhost:3000${path}`, {
    headers: token ? { cookie: `${ADMIN_SESSION_COOKIE}=${token}` } : undefined,
  });
}

function isNext(response: Response): boolean {
  return response.headers.get("x-middleware-next") === "1";
}

describe("admin redirect decision", () => {
  it("allows login path without a session", () => {
    expect(decideAdminRedirect("/admin/login", false)).toEqual({ type: "next" });
  });

  it("redirects protected admin paths without a session", () => {
    expect(decideAdminRedirect("/admin", false)).toEqual({
      type: "redirect",
      location: ADMIN_LOGIN_PATH,
    });
    expect(decideAdminRedirect("/admin/servers", false)).toEqual({
      type: "redirect",
      location: ADMIN_LOGIN_PATH,
    });
  });

  it("allows protected admin paths with a session cookie", () => {
    expect(decideAdminRedirect("/admin", true)).toEqual({ type: "next" });
    expect(decideAdminRedirect("/admin/servers", true)).toEqual({ type: "next" });
  });

  it("does not match paths outside /admin", () => {
    expect(decideAdminRedirect("/administrator", false)).toEqual({ type: "next" });
    expect(decideAdminRedirect("/", false)).toEqual({ type: "next" });
  });
});

describe("admin proxy", () => {
  it("redirects unauthenticated /admin to /admin/login", () => {
    const response = proxy(request("/admin"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost:3000/admin/login");
  });

  it("redirects unauthenticated nested admin pages and drops search params", () => {
    const response = proxy(request("/admin/servers?status=pending"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost:3000/admin/login");
  });

  it("lets /admin/login through without a session", () => {
    expect(isNext(proxy(request("/admin/login")))).toBe(true);
    expect(isNext(proxy(request("/admin/login?reason=expired")))).toBe(true);
  });

  it("lets protected pages through when the session cookie exists", () => {
    expect(isNext(proxy(request("/admin", "some-token")))).toBe(true);
    expect(isNext(proxy(request("/admin/servers", "some-token")))).toBe(true);
  });
});
