import { beforeEach, describe, expect, it, vi } from "vitest";
import { USER_SESSION_COOKIE, hashSessionToken } from "./session";
import type { PublicUser } from "./types";

const mocks = vi.hoisted(() => ({
  getCookie: vi.fn(),
  redirect: vi.fn((url: string): never => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  findUserBySessionTokenHash: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: mocks.getCookie }),
}));

vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({}),
}));

vi.mock("./repository", () => ({
  createSupabaseAccountRepository: () => ({
    findUserBySessionTokenHash: mocks.findUserBySessionTokenHash,
  }),
}));

import { getCurrentUser, getRequestUser, requireAccountPage } from "./guard";

const USER: PublicUser = { id: "user-1", username: "Alice" };

beforeEach(() => {
  mocks.getCookie.mockReset();
  mocks.redirect.mockClear();
  mocks.findUserBySessionTokenHash.mockReset();
});

describe("getRequestUser", () => {
  it("resolves the session cookie for the current request", async () => {
    mocks.getCookie.mockReturnValue({ value: "raw-token" });
    mocks.findUserBySessionTokenHash.mockResolvedValue(USER);

    await expect(getRequestUser()).resolves.toEqual(USER);

    expect(mocks.getCookie).toHaveBeenCalledWith(USER_SESSION_COOKIE);
    expect(mocks.findUserBySessionTokenHash).toHaveBeenCalledWith(
      hashSessionToken("raw-token"),
      expect.any(Date),
    );
  });

  it("returns null without querying the repository when the cookie is missing", async () => {
    mocks.getCookie.mockReturnValue(undefined);

    await expect(getRequestUser()).resolves.toBeNull();
    expect(mocks.findUserBySessionTokenHash).not.toHaveBeenCalled();
  });

  it("returns null for an expired or unknown session", async () => {
    mocks.getCookie.mockReturnValue({ value: "stale-token" });
    mocks.findUserBySessionTokenHash.mockResolvedValue(null);

    await expect(getRequestUser()).resolves.toBeNull();
  });

  it("propagates repository errors", async () => {
    mocks.getCookie.mockReturnValue({ value: "raw-token" });
    mocks.findUserBySessionTokenHash.mockRejectedValue(new Error("db down"));

    await expect(getRequestUser()).rejects.toThrow("db down");
  });
});

describe("getCurrentUser", () => {
  it("returns the resolved user", async () => {
    mocks.getCookie.mockReturnValue({ value: "raw-token" });
    mocks.findUserBySessionTokenHash.mockResolvedValue(USER);

    await expect(getCurrentUser()).resolves.toEqual(USER);
  });

  it("returns null when session resolution fails", async () => {
    mocks.getCookie.mockReturnValue({ value: "raw-token" });
    mocks.findUserBySessionTokenHash.mockRejectedValue(new Error("db down"));

    await expect(getCurrentUser()).resolves.toBeNull();
  });
});

describe("requireAccountPage", () => {
  it("returns the authenticated user", async () => {
    mocks.getCookie.mockReturnValue({ value: "raw-token" });
    mocks.findUserBySessionTokenHash.mockResolvedValue(USER);

    await expect(requireAccountPage()).resolves.toEqual(USER);
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("redirects to /login when there is no user", async () => {
    mocks.getCookie.mockReturnValue(undefined);

    await expect(requireAccountPage()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(mocks.redirect).toHaveBeenCalledWith("/login");
  });

  it("redirects to /login when the session lookup fails", async () => {
    mocks.getCookie.mockReturnValue({ value: "raw-token" });
    mocks.findUserBySessionTokenHash.mockRejectedValue(new Error("db down"));

    await expect(requireAccountPage()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(mocks.redirect).toHaveBeenCalledWith("/login");
  });
});
