import { describe, expect, it } from "vitest";
import {
  buildServerPageView,
  formatLastCheckTime,
  formatServerAddress,
  getSafeServerLinks,
  truncateMotd,
  type ServerPageCheck,
  type ServerPageRecord,
} from "@/lib/server-page";

const baseServer: ServerPageRecord = {
  id: "11111111-1111-4111-8111-111111111111",
  slug: "alpha",
  name: "Альфа",
  ip: "play.alpha.example",
  port: 25565,
  edition: "java",
  description: "Уютное выживание для друзей.",
  tags: ["Выживание"],
  websiteUrl: "https://alpha.example",
  discordUrl: "https://discord.gg/alpha",
  verified: true,
  featured: false,
  createdAt: "2026-12-20T10:00:00.000Z",
};

const onlineCheck: ServerPageCheck = {
  checkedAt: "2026-12-28T17:05:00.000Z",
  online: true,
  playersOnline: 0,
  playersMax: 20,
  latencyMs: 42,
  version: "1.21.4",
  motd: "  Альфа   сервер  ",
};

describe("formatServerAddress", () => {
  it("hides default Java port 25565", () => {
    expect(formatServerAddress({ edition: "java", ip: "play.alpha.example", port: 25565 })).toBe(
      "play.alpha.example",
    );
  });

  it("shows Java port when it is not the default", () => {
    expect(formatServerAddress({ edition: "java", ip: "play.alpha.example", port: 25566 })).toBe(
      "play.alpha.example:25566",
    );
  });

  it("always shows Bedrock port and brackets IPv6 hosts", () => {
    expect(formatServerAddress({ edition: "bedrock", ip: "bedrock.alpha.example", port: 19132 })).toBe(
      "bedrock.alpha.example:19132",
    );
    expect(formatServerAddress({ edition: "bedrock", ip: "2001:db8::1", port: 19132 })).toBe(
      "[2001:db8::1]:19132",
    );
  });
});

describe("buildServerPageView", () => {
  it("returns waiting state when there is no check", () => {
    const view = buildServerPageView(baseServer, null);
    expect(view.status).toBe("unknown");
    expect(view.waitingForFirstCheck).toBe(true);
    expect(view.lastCheckAt).toBeNull();
    expect(view.playersOnline).toBeNull();
    expect(view.playersMax).toBeNull();
    expect(view.version).toBeNull();
    expect(view.motd).toBeNull();
    expect(view.latencyMs).toBeNull();
    expect(view.checkNotice).toBeNull();
    expect(view.address).toBe("play.alpha.example");
  });

  it("maps online check with zero players and trims/normalizes MOTD", () => {
    const view = buildServerPageView(baseServer, onlineCheck);
    expect(view.status).toBe("online");
    expect(view.waitingForFirstCheck).toBe(false);
    expect(view.playersOnline).toBe(0);
    expect(view.playersMax).toBe(20);
    expect(view.version).toBe("1.21.4");
    expect(view.motd).toBe("Альфа сервер");
    expect(view.latencyMs).toBe(42);
    expect(view.lastCheckAt).toBe("2026-12-28T17:05:00.000Z");
    expect(view.checkNotice).toBeNull();
  });

  it("hides players and MOTD for offline check", () => {
    const offline: ServerPageCheck = {
      checkedAt: "2026-12-28T17:10:00.000Z",
      online: false,
      playersOnline: 5,
      playersMax: 20,
      latencyMs: null,
      version: "1.21.4",
      motd: "stale motd",
    };
    const view = buildServerPageView(baseServer, offline);
    expect(view.status).toBe("offline");
    expect(view.waitingForFirstCheck).toBe(false);
    expect(view.playersOnline).toBeNull();
    expect(view.playersMax).toBeNull();
    expect(view.motd).toBeNull();
    expect(view.version).toBeNull();
    expect(view.lastCheckAt).toBe("2026-12-28T17:10:00.000Z");
    expect(view.checkNotice).toBe("Проверка недоступна — показан последний известный статус.");
  });

  it("treats an invalid check date as no check", () => {
    const view = buildServerPageView(baseServer, { ...onlineCheck, checkedAt: "not-a-date" });
    expect(view.status).toBe("unknown");
    expect(view.waitingForFirstCheck).toBe(true);
    expect(view.checkNotice).toBeNull();
  });
});

describe("formatLastCheckTime", () => {
  it("formats UTC date and time", () => {
    expect(formatLastCheckTime("2026-12-28T17:05:00.000Z")).toBe("28.12.2026 17:05 UTC");
  });

  it("returns null for missing or invalid values", () => {
    expect(formatLastCheckTime(null)).toBeNull();
    expect(formatLastCheckTime("bad")).toBeNull();
  });
});

describe("getSafeServerLinks", () => {
  it("keeps http and https links", () => {
    expect(
      getSafeServerLinks({ websiteUrl: "https://alpha.example", discordUrl: "http://discord.example" }),
    ).toEqual({ websiteUrl: "https://alpha.example", discordUrl: "http://discord.example" });
  });

  it("drops unsafe, empty and invalid links", () => {
    expect(
      getSafeServerLinks({
        websiteUrl: "javascript:alert(1)",
        discordUrl: "not a url",
      }),
    ).toEqual({ websiteUrl: null, discordUrl: null });
    expect(getSafeServerLinks({ websiteUrl: "", discordUrl: null })).toEqual({
      websiteUrl: null,
      discordUrl: null,
    });
  });
});

describe("truncateMotd", () => {
  it("returns null for empty MOTD", () => {
    expect(truncateMotd(null)).toBeNull();
    expect(truncateMotd("   \n\t ")).toBeNull();
  });

  it("normalizes whitespace", () => {
    expect(truncateMotd("  Привет\n\n мир  ")).toBe("Привет мир");
  });

  it("truncates long text and adds ellipsis", () => {
    const result = truncateMotd("a".repeat(300), 160);
    expect(result).not.toBeNull();
    expect(result!.length).toBeLessThanOrEqual(160);
    expect(result!.endsWith("…")).toBe(true);
  });
});
