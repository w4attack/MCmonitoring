import { describe, expect, it } from "vitest";
import {
  ALLOWED_TAGS,
  parseApiListParams,
  parseServerForm,
  slugify,
  uniqueSlug,
} from "@/lib/validation/server-schema";

const validInput = {
  name: "  Мой Сервер  ",
  ip: "  MC.Example.COM  ",
  edition: "java" as const,
  description: "  Отличный сервер для друзей и семьи  ",
  tags: ["Выживание", "PvP"],
  contactEmail: "  Owner@Example.COM ",
};

describe("parseServerForm", () => {
  it("normalizes a valid Java server and defaults port to 25565", () => {
    const result = parseServerForm(validInput);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe("Мой Сервер");
      expect(result.data.ip).toBe("mc.example.com");
      expect(result.data.port).toBe(25565);
      expect(result.data.edition).toBe("java");
      expect(result.data.description).toBe("Отличный сервер для друзей и семьи");
      expect(result.data.contactEmail).toBe("owner@example.com");
      expect(result.data.websiteUrl).toBeUndefined();
      expect(result.data.discordUrl).toBeUndefined();
    }
  });

  it("defaults Bedrock port to 19132 and accepts explicit ports", () => {
    const bedrock = parseServerForm({ ...validInput, edition: "bedrock" });
    expect(bedrock.success).toBe(true);
    if (bedrock.success) expect(bedrock.data.port).toBe(19132);

    const custom = parseServerForm({ ...validInput, port: "25570" });
    expect(custom.success).toBe(true);
    if (custom.success) expect(custom.data.port).toBe(25570);
  });

  it("accepts IPv4 and IPv6 addresses", () => {
    const v4 = parseServerForm({ ...validInput, ip: "192.168.1.20" });
    expect(v4.success).toBe(true);
    const v6 = parseServerForm({ ...validInput, ip: "2001:db8::1" });
    expect(v6.success).toBe(true);
  });

  it("rejects an IP with protocol, path or spaces", () => {
    for (const ip of ["http://mc.example.com", "mc.example.com/path", "mc example.com"]) {
      const result = parseServerForm({ ...validInput, ip });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.errors.ip).toBeTruthy();
        expect(result.errors.ip).toMatch(/[\u0400-\u04FF]/);
      }
    }
  });

  it("rejects too short and too long names", () => {
    for (const name of ["A", "x".repeat(41)]) {
      const result = parseServerForm({ ...validInput, name });
      expect(result.success).toBe(false);
      if (!result.success) expect(result.errors.name).toBeTruthy();
    }
  });

  it("rejects description shorter than 10 and longer than 500 chars", () => {
    for (const description of ["short", "x".repeat(501)]) {
      const result = parseServerForm({ ...validInput, description });
      expect(result.success).toBe(false);
      if (!result.success) expect(result.errors.description).toBeTruthy();
    }
  });

  it("rejects empty tags, more than 5 tags and unknown tags", () => {
    const cases = [
      [],
      ["Выживание", "PvP", "Мини-игры", "Креатив", "Анархия", "Моды"],
      ["Неизвестный жанр"],
    ];
    for (const tags of cases) {
      const result = parseServerForm({ ...validInput, tags });
      expect(result.success).toBe(false);
      if (!result.success) expect(result.errors.tags).toBeTruthy();
    }
    expect(ALLOWED_TAGS.length).toBeGreaterThanOrEqual(3);
  });

  it("rejects invalid contact email", () => {
    const result = parseServerForm({ ...validInput, contactEmail: "not-an-email" });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.errors.contactEmail).toBeTruthy();
  });

  it("validates optional urls and treats empty strings as absent", () => {
    const empty = parseServerForm({ ...validInput, websiteUrl: "  ", discordUrl: "" });
    expect(empty.success).toBe(true);
    if (empty.success) {
      expect(empty.data.websiteUrl).toBeUndefined();
      expect(empty.data.discordUrl).toBeUndefined();
    }

    const bad = parseServerForm({ ...validInput, websiteUrl: "not a url" });
    expect(bad.success).toBe(false);
    if (!bad.success) expect(bad.errors.websiteUrl).toBeTruthy();

    const good = parseServerForm({
      ...validInput,
      websiteUrl: "https://mc.example.com",
      discordUrl: "https://discord.gg/example",
    });
    expect(good.success).toBe(true);
    if (good.success) {
      expect(good.data.websiteUrl).toBe("https://mc.example.com");
      expect(good.data.discordUrl).toBe("https://discord.gg/example");
    }
  });

  it("rejects out-of-range and non-numeric ports", () => {
    for (const port of [0, 65536, "abc", 1.5]) {
      const result = parseServerForm({ ...validInput, port });
      expect(result.success).toBe(false);
      if (!result.success) expect(result.errors.port).toBeTruthy();
    }
  });

  it("rejects invalid edition", () => {
    const result = parseServerForm({ ...validInput, edition: "xbox" });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.errors.edition).toBeTruthy();
  });
});

describe("parseServerForm contact email modes", () => {
  it("requires an email by default and in required mode", () => {
    for (const contactEmail of [undefined, "", "   ", null]) {
      const result = parseServerForm({ ...validInput, contactEmail });
      expect(result.success).toBe(false);
      if (!result.success) expect(result.errors.contactEmail).toBeTruthy();
    }

    const explicit = parseServerForm(
      { ...validInput, contactEmail: "" },
      { contactEmailMode: "required" },
    );
    expect(explicit.success).toBe(false);
    if (!explicit.success) expect(explicit.errors.contactEmail).toBeTruthy();
  });

  it("maps empty contact email to null in optional mode", () => {
    for (const contactEmail of [undefined, "", "   ", null]) {
      const result = parseServerForm(
        { ...validInput, contactEmail },
        { contactEmailMode: "optional" },
      );
      expect(result.success).toBe(true);
      if (result.success) expect(result.data.contactEmail).toBeNull();
    }
  });

  it("normalizes a valid email in optional mode and rejects invalid ones", () => {
    const result = parseServerForm(
      { ...validInput, contactEmail: "  Owner@Example.COM " },
      { contactEmailMode: "optional" },
    );
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.contactEmail).toBe("owner@example.com");

    const bad = parseServerForm(
      { ...validInput, contactEmail: "not-an-email" },
      { contactEmailMode: "optional" },
    );
    expect(bad.success).toBe(false);
    if (!bad.success) expect(bad.errors.contactEmail).toBeTruthy();
  });

  it("strips and ignores a supplied email in hidden mode", () => {
    for (const contactEmail of ["not-an-email", "owner@example.com", undefined]) {
      const result = parseServerForm(
        { ...validInput, contactEmail },
        { contactEmailMode: "hidden" },
      );
      expect(result.success).toBe(true);
      if (result.success) expect(result.data.contactEmail).toBeNull();
    }
  });
});

describe("slugify / uniqueSlug", () => {
  it("transliterates Cyrillic and makes a url-safe slug", () => {
    expect(slugify("Мой Сервер 1")).toBe("moy-server-1");
    expect(slugify("  Лучший PvP-Сервер!!! ")).toBe("luchshiy-pvp-server");
  });

  it("returns fallback for empty or punctuation-only names", () => {
    expect(slugify("!!!")).toBe("server");
  });

  it("appends a numeric suffix on collisions", () => {
    const taken = new Set<string>(["moy-server"]);
    expect(uniqueSlug("Мой Сервер", (s) => taken.has(s))).toBe("moy-server-2");

    const taken2 = new Set<string>(["moy-server", "moy-server-2"]);
    expect(uniqueSlug("Мой Сервер", (s) => taken2.has(s))).toBe("moy-server-3");
  });
});

describe("parseApiListParams", () => {
  it("applies defaults limit=50 offset=0", () => {
    const result = parseApiListParams(new URLSearchParams());
    expect(result).toEqual({ success: true, data: { limit: 50, offset: 0 } });
  });

  it("parses valid values", () => {
    const result = parseApiListParams(new URLSearchParams("limit=100&offset=10"));
    expect(result).toEqual({ success: true, data: { limit: 100, offset: 10 } });
  });

  it("rejects invalid values", () => {
    for (const qs of ["limit=0", "limit=101", "limit=abc", "offset=-1", "offset=xyz", "limit=1.5"]) {
      const result = parseApiListParams(new URLSearchParams(qs));
      expect(result.success).toBe(false);
    }
  });
});
