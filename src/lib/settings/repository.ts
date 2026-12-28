import type { SupabaseClient } from "@supabase/supabase-js";
import { parseDisplayMetrics, type DisplayMetrics } from "./display-metrics";

export async function loadDisplayMetrics(client: SupabaseClient): Promise<DisplayMetrics> {
  const { data, error } = await client
    .from("site_settings")
    .select("value")
    .eq("key", "display_metrics")
    .maybeSingle();
  if (error) throw new Error(`loadDisplayMetrics: ${error.message}`);
  return parseDisplayMetrics(data?.value);
}

export async function saveDisplayMetrics(
  client: SupabaseClient,
  metrics: DisplayMetrics,
): Promise<DisplayMetrics> {
  const { error } = await client
    .from("site_settings")
    .upsert({ key: "display_metrics", value: metrics }, { onConflict: "key" });
  if (error) throw new Error(`saveDisplayMetrics: ${error.message}`);
  return metrics;
}
