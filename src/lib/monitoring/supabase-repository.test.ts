import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseMonitoringRepository } from "@/lib/monitoring/supabase-repository";
import type { CheckRow } from "@/lib/monitoring/runner";

function upsertClient(error: { message: string } | null = null) {
  const calls: Array<{ table: string; payload: unknown; options: unknown }> = [];
  const client = {
    from: vi.fn((table: string) => ({
      upsert: vi.fn(async (payload: unknown, options: unknown) => {
        calls.push({ table, payload, options });
        return { error };
      }),
    })),
  } as unknown as SupabaseClient;
  return { client, calls };
}

const CHECK: CheckRow = {
  serverId: "s1",
  bucketAt: "2026-12-28T12:00:00.000Z",
  checkedAt: "2026-12-28T12:03:45.000Z",
  online: true,
  playersOnline: 10,
  playersMax: 20,
  latencyMs: 42,
  version: "1.21",
  motd: "Hello",
};

describe("createSupabaseMonitoringRepository", () => {
  it("lists approved servers page by page in id order", async () => {
    const firstPage = Array.from({ length: 500 }, (_, i) => ({
      id: `s-${String(i).padStart(3, "0")}`,
      ip: "mc.example.com",
      port: 25565,
      edition: i === 0 ? "bedrock" : "java",
    }));
    const pages = [
      { data: firstPage, error: null },
      { data: [{ id: "s-500", ip: "mc.example.com", port: 25565, edition: "java" }], error: null },
    ];
    let pageIndex = 0;
    const builder: Record<string, ReturnType<typeof vi.fn>> = {};
    builder.select = vi.fn(() => builder);
    builder.eq = vi.fn(() => builder);
    builder.order = vi.fn(() => builder);
    builder.range = vi.fn(async () => pages[pageIndex++]);
    const client = { from: vi.fn(() => builder) } as unknown as SupabaseClient;

    const servers = await createSupabaseMonitoringRepository(client).listApprovedServers();

    expect(servers).toHaveLength(501);
    expect(servers[0]).toMatchObject({ id: "s-000", edition: "bedrock" });
    expect(servers[500]).toMatchObject({ id: "s-500", edition: "java" });
    expect(builder.eq).toHaveBeenCalledWith("status", "approved");
    expect(builder.order).toHaveBeenCalledWith("id", { ascending: true });
    expect(builder.range).toHaveBeenNthCalledWith(1, 0, 499);
    expect(builder.range).toHaveBeenNthCalledWith(2, 500, 999);
  });

  it("upserts checks by server and 5-minute bucket", async () => {
    const { client, calls } = upsertClient();

    await createSupabaseMonitoringRepository(client).saveChecks([CHECK]);

    expect(calls).toHaveLength(1);
    expect(calls[0]).toEqual({
      table: "server_checks",
      payload: [
        {
          server_id: "s1",
          bucket_at: "2026-12-28T12:00:00.000Z",
          checked_at: "2026-12-28T12:03:45.000Z",
          online: true,
          players_online: 10,
          players_max: 20,
          latency_ms: 42,
          version: "1.21",
          motd: "Hello",
        },
      ],
      options: { onConflict: "server_id,bucket_at" },
    });
  });

  it("skips empty check batches and surfaces check upsert errors", async () => {
    const { client, calls } = upsertClient();
    const repository = createSupabaseMonitoringRepository(client);
    await repository.saveChecks([]);
    expect(calls).toHaveLength(0);

    const failing = upsertClient({ message: "boom" });
    await expect(
      createSupabaseMonitoringRepository(failing.client).saveChecks([CHECK]),
    ).rejects.toThrow("saveChecks: boom");
  });

  it("upserts daily statistics by server and day with updated_at", async () => {
    const { client, calls } = upsertClient();

    await createSupabaseMonitoringRepository(client).upsertDailyStats([
      {
        serverId: "s1",
        day: "2026-12-28",
        checksTotal: 4,
        checksOnline: 3,
        avgPlayers: 12.3,
        peakPlayers: 20,
      },
    ]);

    expect(calls).toHaveLength(1);
    expect(calls[0].table).toBe("server_daily_stats");
    expect(calls[0].options).toEqual({ onConflict: "server_id,day" });
    const payload = calls[0].payload as Array<Record<string, unknown>>;
    expect(payload).toHaveLength(1);
    expect(payload[0]).toMatchObject({
      server_id: "s1",
      day: "2026-12-28",
      checks_total: 4,
      checks_online: 3,
      avg_players: 12.3,
      peak_players: 20,
    });
    expect(typeof payload[0].updated_at).toBe("string");
    expect(Number.isNaN(Date.parse(payload[0].updated_at as string))).toBe(false);
  });

  it("skips empty daily batches and surfaces daily upsert errors", async () => {
    const { client, calls } = upsertClient();
    const repository = createSupabaseMonitoringRepository(client);
    await repository.upsertDailyStats([]);
    expect(calls).toHaveLength(0);

    const failing = upsertClient({ message: "boom" });
    await expect(
      createSupabaseMonitoringRepository(failing.client).upsertDailyStats([
        {
          serverId: "s1",
          day: "2026-12-28",
          checksTotal: 1,
          checksOnline: 1,
          avgPlayers: 1,
          peakPlayers: 1,
        },
      ]),
    ).rejects.toThrow("upsertDailyStats: boom");
  });

  it("refreshes daily stats atomically through the RPC and surfaces errors", async () => {
    const rpc = vi.fn(async () => ({ error: null }));
    const client = { rpc } as unknown as SupabaseClient;
    const repository = createSupabaseMonitoringRepository(client);

    await repository.refreshDailyStats?.("s1", "2026-12-28");

    expect(rpc).toHaveBeenCalledWith("refresh_server_daily_stats", {
      p_server_id: "s1",
      p_day: "2026-12-28",
    });

    const failing = {
      rpc: vi.fn(async () => ({ error: { message: "boom" } })),
    } as unknown as SupabaseClient;
    await expect(
      createSupabaseMonitoringRepository(failing).refreshDailyStats?.("s1", "2026-12-28"),
    ).rejects.toThrow("refreshDailyStats: boom");
  });

  it("deletes checks before the cutoff and returns the deleted count", async () => {
    const lt = vi.fn(async () => ({ error: null, count: 3 }));
    const builder = { delete: vi.fn(() => builder), lt };
    const client = { from: vi.fn(() => builder) } as unknown as SupabaseClient;
    const cutoff = new Date("2026-11-28T12:03:45.000Z");

    const deleted = await createSupabaseMonitoringRepository(client).deleteChecksBefore(cutoff);

    expect(deleted).toBe(3);
    expect(client.from).toHaveBeenCalledWith("server_checks");
    expect(builder.delete).toHaveBeenCalledWith({ count: "exact" });
    expect(lt).toHaveBeenCalledWith("checked_at", cutoff.toISOString());
  });
});
