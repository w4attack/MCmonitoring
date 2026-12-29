import { describe, expect, it } from "vitest";
import { parseServerForm } from "@/lib/validation/server-schema";

const validInput = {
  name: "Мой Сервер",
  ip: "mc.example.com",
  edition: "java" as const,
  description: "Отличный сервер для друзей и семьи",
  tags: ["Выживание"],
  contactEmail: "owner@example.com",
};

describe("server form security limits", () => {
  it("rejects malformed IPv6 addresses while accepting valid ones", () => {
    for (const ip of [":::1", "1:::2", "1:2:3:4:5:6:7:8:9", "2001:db8:::1"]) {
      const result = parseServerForm({ ...validInput, ip });
      expect(result.success, ip).toBe(false);
      if (!result.success) expect(result.errors.ip).toBeTruthy();
    }

    for (const ip of ["2001:db8::1", "::1", "::ffff:192.0.2.1"]) {
      const result = parseServerForm({ ...validInput, ip });
      expect(result.success, ip).toBe(true);
    }
  });

  it("rejects non-string and non-number port values", () => {
    for (const port of [true, false, [25565], { value: 25565 }, "12abc", "1e3", "0x10"]) {
      const result = parseServerForm({ ...validInput, port });
      expect(result.success, String(port)).toBe(false);
      if (!result.success) expect(result.errors.port).toBeTruthy();
    }
  });

  it("accepts strict numeric and digit-string ports", () => {
    for (const port of [1, 25565, "19132", " 19132 "]) {
      expect(parseServerForm({ ...validInput, port }).success, String(port)).toBe(true);
    }
  });

  it("rejects an email longer than 254 characters", () => {
    const email = `${"a".repeat(245)}@example.com`;
    expect(email.length).toBeGreaterThan(254);
    const result = parseServerForm({ ...validInput, contactEmail: email });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.errors.contactEmail).toBeTruthy();
  });

  it("rejects website and Discord URLs longer than 1000 characters", () => {
    const url = `https://example.com/${"a".repeat(1000)}`;
    const website = parseServerForm({ ...validInput, websiteUrl: url });
    expect(website.success).toBe(false);
    if (!website.success) expect(website.errors.websiteUrl).toBeTruthy();

    const discord = parseServerForm({ ...validInput, discordUrl: url });
    expect(discord.success).toBe(false);
    if (!discord.success) expect(discord.errors.discordUrl).toBeTruthy();
  });
});
