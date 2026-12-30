import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  loadDisplayMetrics,
  loadSubmissionContactMode,
  saveDisplayMetrics,
  saveSubmissionContactMode,
} from "@/lib/settings";

const METRICS = {
  uptime: false,
  avgPlayers: true,
  peakPlayers: false,
  playersCount: true,
  lastCheck: false,
};

describe("loadDisplayMetrics", () => {
  it("reads and parses the display_metrics row", async () => {
    const builder: Record<string, ReturnType<typeof vi.fn>> = {};
    for (const method of ["select", "eq"]) {
      builder[method] = vi.fn(() => builder);
    }
    builder.maybeSingle = vi.fn(async () => ({ data: { value: METRICS }, error: null }));
    const client = { from: vi.fn(() => builder) } as unknown as SupabaseClient;

    const result = await loadDisplayMetrics(client);

    expect(client.from).toHaveBeenCalledWith("site_settings");
    expect(builder.select).toHaveBeenCalledWith("value");
    expect(builder.eq).toHaveBeenCalledWith("key", "display_metrics");
    expect(result).toEqual(METRICS);
  });

  it("returns defaults when the row is missing and throws on database errors", async () => {
    const missing = {
      select: vi.fn(() => missing),
      eq: vi.fn(() => missing),
      maybeSingle: vi.fn(async () => ({ data: null, error: null })),
    };
    const missingClient = { from: vi.fn(() => missing) } as unknown as SupabaseClient;
    await expect(loadDisplayMetrics(missingClient)).resolves.toEqual({
      uptime: true,
      avgPlayers: true,
      peakPlayers: true,
      playersCount: true,
      lastCheck: true,
    });

    const failing = {
      select: vi.fn(() => failing),
      eq: vi.fn(() => failing),
      maybeSingle: vi.fn(async () => ({ data: null, error: { message: "db down" } })),
    };
    const failingClient = { from: vi.fn(() => failing) } as unknown as SupabaseClient;
    await expect(loadDisplayMetrics(failingClient)).rejects.toThrow("loadDisplayMetrics: db down");
  });
});

describe("saveDisplayMetrics", () => {
  it("upserts the display_metrics row by key", async () => {
    const upsert = vi.fn(async () => ({ error: null }));
    const client = {
      from: vi.fn(() => ({ upsert })),
    } as unknown as SupabaseClient;

    const result = await saveDisplayMetrics(client, METRICS);

    expect(client.from).toHaveBeenCalledWith("site_settings");
    expect(upsert).toHaveBeenCalledWith(
      { key: "display_metrics", value: METRICS },
      { onConflict: "key" },
    );
    expect(result).toEqual(METRICS);
  });

  it("throws a contextual error when saving fails", async () => {
    const upsert = vi.fn(async () => ({ error: { message: "permission denied" } }));
    const client = {
      from: vi.fn(() => ({ upsert })),
    } as unknown as SupabaseClient;

    await expect(saveDisplayMetrics(client, METRICS)).rejects.toThrow(
      "saveDisplayMetrics: permission denied",
    );
  });
});

describe("loadSubmissionContactMode", () => {
  it("reads and parses the submission_contact_mode row", async () => {
    const builder: Record<string, ReturnType<typeof vi.fn>> = {};
    for (const method of ["select", "eq"]) {
      builder[method] = vi.fn(() => builder);
    }
    builder.maybeSingle = vi.fn(async () => ({ data: { value: "required" }, error: null }));
    const client = { from: vi.fn(() => builder) } as unknown as SupabaseClient;

    const result = await loadSubmissionContactMode(client);

    expect(client.from).toHaveBeenCalledWith("site_settings");
    expect(builder.select).toHaveBeenCalledWith("value");
    expect(builder.eq).toHaveBeenCalledWith("key", "submission_contact_mode");
    expect(result).toBe("required");
  });

  it("falls back to optional when the row is missing or malformed", async () => {
    const missing = {
      select: vi.fn(() => missing),
      eq: vi.fn(() => missing),
      maybeSingle: vi.fn(async () => ({ data: null, error: null })),
    };
    await expect(
      loadSubmissionContactMode({ from: vi.fn(() => missing) } as unknown as SupabaseClient),
    ).resolves.toBe("optional");

    const malformed = {
      select: vi.fn(() => malformed),
      eq: vi.fn(() => malformed),
      maybeSingle: vi.fn(async () => ({ data: { value: "public" }, error: null })),
    };
    await expect(
      loadSubmissionContactMode({ from: vi.fn(() => malformed) } as unknown as SupabaseClient),
    ).resolves.toBe("optional");
  });

  it("throws a contextual error on database errors", async () => {
    const failing = {
      select: vi.fn(() => failing),
      eq: vi.fn(() => failing),
      maybeSingle: vi.fn(async () => ({ data: null, error: { message: "db down" } })),
    };
    await expect(
      loadSubmissionContactMode({ from: vi.fn(() => failing) } as unknown as SupabaseClient),
    ).rejects.toThrow("loadSubmissionContactMode: db down");
  });
});

describe("saveSubmissionContactMode", () => {
  it("upserts the submission_contact_mode row by key", async () => {
    const upsert = vi.fn(async () => ({ error: null }));
    const client = {
      from: vi.fn(() => ({ upsert })),
    } as unknown as SupabaseClient;

    const result = await saveSubmissionContactMode(client, "hidden");

    expect(client.from).toHaveBeenCalledWith("site_settings");
    expect(upsert).toHaveBeenCalledWith(
      { key: "submission_contact_mode", value: "hidden" },
      { onConflict: "key" },
    );
    expect(result).toBe("hidden");
  });

  it("throws a contextual error when saving fails", async () => {
    const upsert = vi.fn(async () => ({ error: { message: "permission denied" } }));
    const client = {
      from: vi.fn(() => ({ upsert })),
    } as unknown as SupabaseClient;

    await expect(saveSubmissionContactMode(client, "optional")).rejects.toThrow(
      "saveSubmissionContactMode: permission denied",
    );
  });
});
