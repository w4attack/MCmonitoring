import type { SupabaseClient } from "@supabase/supabase-js";
import { getUtcDay } from "@/lib/utc";
import {
  aggregateBuckets,
  aggregateDailyStats,
  type AggregatedPeriod,
  type CheckSample,
  type DailyStatsSample,
  type Period,
} from "./aggregate";

const DAY_MS = 24 * 60 * 60 * 1000;

interface CheckRow {
  checked_at: string;
  online: boolean;
  players_online: number | null;
}

interface DailyRow {
  day: string;
  checks_total: number | string | null;
  checks_online: number | string | null;
  avg_players: number | string | null;
  peak_players: number | string | null;
}

export async function loadServerStats(
  client: SupabaseClient,
  serverId: string,
  period: Period,
  now: Date = new Date(),
): Promise<AggregatedPeriod> {
  if (period === "day") {
    const since = new Date(now.getTime() - DAY_MS).toISOString();
    const { data, error } = await client
      .from("server_checks")
      .select("checked_at, online, players_online")
      .eq("server_id", serverId)
      .gte("checked_at", since)
      .lte("checked_at", now.toISOString())
      .order("checked_at", { ascending: true });
    if (error) throw new Error(`loadServerStats day: ${error.message}`);

    const samples: CheckSample[] = ((data ?? []) as CheckRow[]).map((row) => ({
      checkedAt: row.checked_at,
      online: Boolean(row.online),
      playersOnline: row.players_online,
    }));
    return aggregateBuckets(samples, "day", now);
  }

  const days = period === "week" ? 7 : 30;
  const startDay = getUtcDay(new Date(now.getTime() - (days - 1) * DAY_MS));
  const today = getUtcDay(now);
  const { data, error } = await client
    .from("server_daily_stats")
    .select("day, checks_total, checks_online, avg_players, peak_players")
    .eq("server_id", serverId)
    .gte("day", startDay)
    .lte("day", today)
    .order("day", { ascending: true });
  if (error) throw new Error(`loadServerStats ${period}: ${error.message}`);

  const rows: DailyStatsSample[] = ((data ?? []) as DailyRow[]).map((row) => ({
    day: row.day,
    checksTotal: row.checks_total,
    checksOnline: row.checks_online,
    avgPlayers: row.avg_players,
    peakPlayers: row.peak_players,
  }));
  return aggregateDailyStats(rows, period, now);
}

export async function loadApprovedServerStats(
  client: SupabaseClient,
  slug: string,
  period: Period,
  now: Date = new Date(),
): Promise<AggregatedPeriod | null> {
  const { data, error } = await client
    .from("servers")
    .select("id")
    .eq("slug", slug)
    .eq("status", "approved")
    .maybeSingle();
  if (error) throw new Error(`loadApprovedServerStats server: ${error.message}`);
  if (!data) return null;
  const serverId = (data as { id: string }).id;
  return loadServerStats(client, serverId, period, now);
}
