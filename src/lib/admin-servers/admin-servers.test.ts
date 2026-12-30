import { describe, expect, it } from "vitest";
import {
  buildAdminServersHref,
  getAdminStatusLabel,
  parseAdminServersSearchParams,
} from "@/lib/admin-servers/params";
import {
  isServerId,
  parseAdminServerUpdateInput,
  parseFlagsInput,
  parseRejectReasonInput,
} from "@/lib/admin-servers/validation";

const VALID_UPDATE = {
  name: "  Тестовый сервер  ",
  ip: "  MC.Example.COM  ",
  port: "25565",
  edition: "java",
  description: "  Уютный сервер для игры с друзьями.  ",
  tags: ["Выживание", "PvP"],
  contactEmail: "  Owner@Example.COM  ",
  websiteUrl: "  ",
  discordUrl: "  https://discord.gg/example  ",
  featured: true,
  verified: false,
};

describe("admin server list params", () => {
  it("defaults to all statuses and page 1", () => {
    expect(parseAdminServersSearchParams({})).toEqual({ status: "all", page: 1 });
  });

  it("parses status filters and first array value", () => {
    expect(parseAdminServersSearchParams({ status: "pending" }).status).toBe("pending");
    expect(parseAdminServersSearchParams({ status: ["approved", "rejected"] }).status).toBe(
      "approved",
    );
    expect(parseAdminServersSearchParams({ status: "rejected", page: "3" })).toEqual({
      status: "rejected",
      page: 3,
    });
  });

  it("ignores invalid status and page values", () => {
    expect(parseAdminServersSearchParams({ status: "deleted", page: "-2" })).toEqual({
      status: "all",
      page: 1,
    });
    expect(parseAdminServersSearchParams({ page: "abc" }).page).toBe(1);
    expect(parseAdminServersSearchParams({ page: "0" }).page).toBe(1);
  });

  it("builds clean filter and pagination links", () => {
    expect(buildAdminServersHref({})).toBe("/admin/servers");
    expect(buildAdminServersHref({ status: "all", page: 1 })).toBe("/admin/servers");
    expect(buildAdminServersHref({ status: "pending" })).toBe(
      "/admin/servers?status=pending",
    );
    expect(buildAdminServersHref({ status: "all", page: 2 })).toBe(
      "/admin/servers?page=2",
    );
    expect(buildAdminServersHref({ status: "rejected", page: 3 })).toBe(
      "/admin/servers?status=rejected&page=3",
    );
  });

  it("returns Russian labels for moderation statuses", () => {
    expect(getAdminStatusLabel("pending")).toBe("Ожидает");
    expect(getAdminStatusLabel("approved")).toBe("Одобрен");
    expect(getAdminStatusLabel("rejected")).toBe("Отклонён");
  });
});

describe("admin server update validation", () => {
  it("normalizes fields and preserves moderation flags", () => {
    const result = parseAdminServerUpdateInput(VALID_UPDATE);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.featured).toBe(true);
      expect(result.data.verified).toBe(false);
      expect(result.data.data).toMatchObject({
        name: "Тестовый сервер",
        ip: "mc.example.com",
        port: 25565,
        edition: "java",
        description: "Уютный сервер для игры с друзьями.",
        tags: ["Выживание", "PvP"],
        contactEmail: "owner@example.com",
        discordUrl: "https://discord.gg/example",
      });
      expect(result.data.data.websiteUrl).toBeUndefined();
    }
  });

  it("returns field-level errors for invalid server data", () => {
    const result = parseAdminServerUpdateInput({
      ...VALID_UPDATE,
      name: "A",
      ip: "http://mc.example.com",
      port: 70000,
      tags: [],
      contactEmail: "bad",
      discordUrl: "javascript:alert(1)",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      for (const field of ["name", "ip", "port", "tags", "contactEmail", "discordUrl"]) {
        expect(result.errors[field]).toBeTruthy();
      }
    }
  });

  it("treats contact email as optional for admin updates", () => {
    for (const contactEmail of [undefined, "", "   ", null]) {
      const result = parseAdminServerUpdateInput({ ...VALID_UPDATE, contactEmail });
      expect(result.success).toBe(true);
      if (result.success) expect(result.data.data.contactEmail).toBeNull();
    }
  });

  it("rejects missing or non-boolean flags", () => {
    const missing = parseAdminServerUpdateInput({
      ...VALID_UPDATE,
      featured: undefined,
      verified: undefined,
    });
    expect(missing.success).toBe(false);
    if (!missing.success) {
      expect(missing.errors.featured).toBeTruthy();
      expect(missing.errors.verified).toBeTruthy();
    }

    const bad = parseAdminServerUpdateInput({ ...VALID_UPDATE, featured: "yes" });
    expect(bad.success).toBe(false);
    if (!bad.success) expect(bad.errors.featured).toBeTruthy();
  });

  it("handles non-object input without throwing", () => {
    const result = parseAdminServerUpdateInput(null);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(Object.keys(result.errors).length).toBeGreaterThan(0);
    }
  });
});

describe("reject reason and flag validation", () => {
  it("trims a valid reject reason", () => {
    expect(parseRejectReasonInput({ reason: "  Нарушение правил  " })).toEqual({
      success: true,
      data: { reason: "Нарушение правил" },
    });
  });

  it("rejects empty, too long or non-string reasons", () => {
    for (const input of [
      { reason: "   " },
      { reason: "x".repeat(301) },
      {},
      null,
      { reason: 123 },
    ]) {
      const result = parseRejectReasonInput(input);
      expect(result.success).toBe(false);
      if (!result.success) expect(result.errors.reason).toMatch(/причин/i);
    }
  });

  it("validates flags payload", () => {
    expect(parseFlagsInput({ featured: true, verified: false })).toEqual({
      success: true,
      data: { featured: true, verified: false },
    });

    for (const input of [null, {}, { featured: true, verified: "no" }]) {
      const result = parseFlagsInput(input);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.errors.featured ?? result.errors.verified).toBeTruthy();
      }
    }
  });
});

describe("server id validation", () => {
  it("accepts a UUID and rejects malformed ids", () => {
    expect(isServerId("11111111-1111-4111-8111-111111111111")).toBe(true);
    for (const id of ["", "not-a-uuid", "11111111-1111-4111-8111", "1111-1111"]) {
      expect(isServerId(id)).toBe(false);
    }
  });
});
