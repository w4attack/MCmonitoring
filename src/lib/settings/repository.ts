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
