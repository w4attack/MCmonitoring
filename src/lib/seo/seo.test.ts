import { describe, expect, it } from "vitest";
import type { ServerPageRecord } from "@/lib/server-page/types";
import {
  buildMissingServerMetadata,
  buildRobotsConfig,
  buildServerMetaDescription,
  buildServerMetadata,
  buildSitemapEntries,
  normalizeSiteUrl,
  truncateMetaText,
} from "@/lib/seo";

const JAVA_SERVER: ServerPageRecord = {
  id: "11111111-1111-4111-8111-111111111111",
  slug: "mir-vyzhivaniya",
  name: "Мир Выживания",
  ip: "mc.example.com",
  port: 25565,
  edition: "java",
  description: "  Уютный   сервер\nдля друзей и долгих приключений.  ",
  tags: ["Выживание"],
  websiteUrl: "https://example.com",
  discordUrl: null,
  verified: false,
  featured: false,
  createdAt: "2026-12-28T00:00:00.000Z",
};

const BEDROCK_SERVER: ServerPageRecord = {
  ...JAVA_SERVER,
  id: "22222222-2222-4222-8222-222222222222",
  slug: "bedrock-world",
  name: "Bedrock World",
  edition: "bedrock",
  description: "Кросс-платформенный мир для мобильных игроков.",
};

describe("normalizeSiteUrl", () => {
  it("trims spaces and trailing slashes", () => {
    expect(normalizeSiteUrl(" https://mcmonitoring.example/ ")).toBe(
      "https://mcmonitoring.example",
    );
    expect(normalizeSiteUrl("http://localhost:3000///")).toBe("http://localhost:3000");
    expect(normalizeSiteUrl("https://example.com/site/")).toBe("https://example.com/site");
  });

  it("falls back to localhost for missing or invalid URLs", () => {
    expect(normalizeSiteUrl(undefined)).toBe("http://localhost:3000");
    expect(normalizeSiteUrl("")).toBe("http://localhost:3000");
    expect(normalizeSiteUrl("ftp://example.com")).toBe("http://localhost:3000");
    expect(normalizeSiteUrl("not a url")).toBe("http://localhost:3000");
  });
});

describe("buildServerMetadata", () => {
  it("builds a unique Russian title, description, canonical and Open Graph tags", () => {
    const metadata = buildServerMetadata(JAVA_SERVER, "https://mcmonitoring.example/");
    const description = metadata.description ?? "";

    expect(metadata.title).toBe("Мир Выживания — Minecraft Java сервер");
    expect(description.length).toBeLessThanOrEqual(160);
    expect(description).toContain("Мир Выживания");
    expect(description).toContain("Уютный сервер для друзей и долгих приключений.");
    expect(metadata.alternates).toEqual({
      canonical: "https://mcmonitoring.example/server/mir-vyzhivaniya",
    });
    expect(metadata.openGraph).toMatchObject({
      type: "website",
      locale: "ru_RU",
      siteName: "MCmonitoring",
      url: "https://mcmonitoring.example/server/mir-vyzhivaniya",
      title: "Мир Выживания — Minecraft Java сервер — MCmonitoring",
      description,
    });
    expect(metadata.twitter).toMatchObject({
      card: "summary",
      title: "Мир Выживания — Minecraft Java сервер — MCmonitoring",
      description,
    });
  });

  it("uses Bedrock label and distinct metadata for another server", () => {
    const javaMeta = buildServerMetadata(JAVA_SERVER, "https://mcmonitoring.example");
    const bedrockMeta = buildServerMetadata(BEDROCK_SERVER, "https://mcmonitoring.example");

    expect(bedrockMeta.title).toBe("Bedrock World — Minecraft Bedrock сервер");
    expect(bedrockMeta.description).not.toBe(javaMeta.description);
    expect(bedrockMeta.openGraph).toMatchObject({
      url: "https://mcmonitoring.example/server/bedrock-world",
      title: "Bedrock World — Minecraft Bedrock сервер — MCmonitoring",
    });
  });

  it("truncates long descriptions with an ellipsis within 160 characters", () => {
    const longServer: ServerPageRecord = {
      ...JAVA_SERVER,
      description: "Очень длинное описание. ".repeat(20),
    };
    const description = buildServerMetaDescription(longServer);
    expect(description.length).toBeLessThanOrEqual(160);
    expect(description.endsWith("…")).toBe(true);
    expect(truncateMetaText("Короткий текст", 160)).toBe("Короткий текст");
  });
});

describe("buildMissingServerMetadata", () => {
  it("returns noindex Russian metadata for missing or unavailable servers", () => {
    expect(buildMissingServerMetadata("not_found")).toMatchObject({
      title: "Сервер не найден",
      robots: { index: false, follow: false },
    });
    expect(buildMissingServerMetadata("unavailable")).toMatchObject({
      title: "Сервер временно недоступен",
      robots: { index: false, follow: false },
    });
  });
});

describe("buildSitemapEntries", () => {
  it("lists home, add form and approved server URLs with lastModified", () => {
    const entries = buildSitemapEntries(
      [
        { slug: "mir-vyzhivaniya", updatedAt: "2026-12-28T10:00:00.000Z" },
        { slug: "bedrock-world", updatedAt: "not-a-date" },
      ],
      "https://mcmonitoring.example/",
    );

    expect(entries[0]).toMatchObject({
      url: "https://mcmonitoring.example/",
      changeFrequency: "hourly",
      priority: 1,
    });
    expect(entries[1]).toMatchObject({
      url: "https://mcmonitoring.example/add",
      changeFrequency: "monthly",
      priority: 0.5,
    });
    expect(entries[2]).toEqual({
      url: "https://mcmonitoring.example/server/mir-vyzhivaniya",
      lastModified: new Date("2026-12-28T10:00:00.000Z"),
      changeFrequency: "daily",
      priority: 0.8,
    });
    expect(entries[3]).toEqual({
      url: "https://mcmonitoring.example/server/bedrock-world",
      lastModified: undefined,
      changeFrequency: "daily",
      priority: 0.8,
    });
  });

  it("works with an empty server list", () => {
    expect(buildSitemapEntries([], "http://localhost:3000")).toHaveLength(2);
  });
});

describe("buildRobotsConfig", () => {
  it("allows public pages, blocks admin and API, and points to sitemap", () => {
    expect(buildRobotsConfig("https://mcmonitoring.example/")).toEqual({
      rules: {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/api/"],
      },
      sitemap: "https://mcmonitoring.example/sitemap.xml",
      host: "https://mcmonitoring.example",
    });
  });
});
