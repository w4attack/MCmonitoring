import { afterEach, describe, expect, it, vi } from "vitest";
import { ADMIN_SESSION_COOKIE } from "@/lib/auth/config";

const mocks = vi.hoisted(() => ({
  getCookie: vi.fn(),
  revokeSession: vi.fn(async () => {}),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: mocks.getCookie }),
}));

vi.mock("@/lib/auth/supabase-rest", () => ({
  createSupabaseAuthApi: () => ({ revokeSession: mocks.revokeSession }),
}));

import { POST } from "./route";

afterEach(() => {
  mocks.getCookie.mockReset();
  mocks.revokeSession.mockClear();
});

describe("POST /api/admin/auth/logout", () => {
  it("revokes the session token and clears the admin cookie", async () => {
    mocks.getCookie.mockReturnValue({ value: "access-token-123" });

    const response = await POST();

    expect(mocks.getCookie).toHaveBeenCalledWith(ADMIN_SESSION_COOKIE);
    expect(mocks.revokeSession).toHaveBeenCalledWith("access-token-123");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${ADMIN_SESSION_COOKIE}=`);
    expect(setCookie).toContain("Max-Age=0");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("Path=/");
    expect(setCookie).toContain("SameSite=lax");
  });

  it("clears the cookie without revoking when no token is present", async () => {
    mocks.getCookie.mockReturnValue(undefined);

    const response = await POST();

    expect(mocks.revokeSession).not.toHaveBeenCalled();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(response.headers.get("set-cookie") ?? "").toContain(`${ADMIN_SESSION_COOKIE}=`);
  });
});
