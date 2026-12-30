import { describe, expect, it } from "vitest";
import type { CatalogServerCardData } from "./types";
import { DEFAULT_DISPLAY_METRICS } from "@/lib/settings/display-metrics";
import { buildCatalogSummary } from "./summary";

function card(overrides: Partial<CatalogServerCardData> = {}): CatalogServerCardData {
  return {
    id: "srv-1",
    slug: "srv-1",
    name: "Server",
    ip: "mc.example.com",
    port: 25565,
    edition: "java",
    description: "Test server",
    tags: ["Выживание"],
    verified: false,
    featured: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    status: "online",
    playersOnline: 10,
    playersMax: 20,
    lastCheckAt: "2026-01-01T00:00:00.000Z",
    uptime24h: 100,
    avgPlayers24h: 8,
    ...overrides,
  };
}

describe("buildCatalogSummary", () => {
  it("counts approved servers, online servers and current players", () => {
    const summary = buildCatalogSummary(
      [
        card({ id: "a", status: "online", playersOnline: 12 }),
        card({ id: "b", status: "online", playersOnline: 0 }),
        card({ id: "c", status: "offline", playersOnline: null }),
        card({ id: "d", status: "unknown", playersOnline: null }),
      ],
      DEFAULT_DISPLAY_METRICS,
    );

    expect(summary).toEqual({ total: 4, online: 2, playersOnline: 12 });
  });

  it("hides players when the display setting is off", () => {
    const summary = buildCatalogSummary(
      [card({ status: "online", playersOnline: 12 })],
      { ...DEFAULT_DISPLAY_METRICS, playersCount: false },
    );

    expect(summary).toEqual({ total: 1, online: 1, playersOnline: null });
  });

  it("returns null players when no server reports a player count", () => {
    const summary = buildCatalogSummary(
      [
        card({ id: "a", status: "unknown", playersOnline: null }),
        card({ id: "b", status: "offline", playersOnline: null }),
      ],
      DEFAULT_DISPLAY_METRICS,
    );

    expect(summary).toEqual({ total: 2, online: 0, playersOnline: null });
  });

  it("handles an empty catalog", () => {
    expect(buildCatalogSummary([], DEFAULT_DISPLAY_METRICS)).toEqual({
      total: 0,
      online: 0,
      playersOnline: null,
    });
  });
});
