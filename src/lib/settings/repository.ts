import type { SupabaseClient } from "@supabase/supabase-js";
import { parseDisplayMetrics, type DisplayMetrics } from "./display-metrics";
import {
  parseSubmissionContactMode,
  type SubmissionContactMode,
} from "./submission-contact";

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

export async function loadSubmissionContactMode(
  client: SupabaseClient,
): Promise<SubmissionContactMode> {
  const { data, error } = await client
    .from("site_settings")
    .select("value")
    .eq("key", "submission_contact_mode")
    .maybeSingle();
  if (error) throw new Error(`loadSubmissionContactMode: ${error.message}`);
  return parseSubmissionContactMode(data?.value);
}

export async function saveSubmissionContactMode(
  client: SupabaseClient,
  mode: SubmissionContactMode,
): Promise<SubmissionContactMode> {
  const { error } = await client
    .from("site_settings")
    .upsert({ key: "submission_contact_mode", value: mode }, { onConflict: "key" });
  if (error) throw new Error(`saveSubmissionContactMode: ${error.message}`);
  return mode;
}
