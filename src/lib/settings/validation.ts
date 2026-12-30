import { z } from "zod";
import { DISPLAY_METRIC_OPTIONS, type DisplayMetrics } from "./display-metrics";
import {
  isSubmissionContactMode,
  type SubmissionContactMode,
} from "./submission-contact";

function invalidMessage(key: keyof DisplayMetrics): string {
  const option = DISPLAY_METRIC_OPTIONS.find((item) => item.key === key);
  return `Некорректное значение настройки «${option?.label ?? key}»`;
}

const displayMetricsSchema = z.object({
  uptime: z.boolean({ error: invalidMessage("uptime") }),
  avgPlayers: z.boolean({ error: invalidMessage("avgPlayers") }),
  peakPlayers: z.boolean({ error: invalidMessage("peakPlayers") }),
  playersCount: z.boolean({ error: invalidMessage("playersCount") }),
  lastCheck: z.boolean({ error: invalidMessage("lastCheck") }),
});

export type DisplayMetricsInputParseResult =
  | { success: true; data: DisplayMetrics }
  | { success: false; errors: Record<keyof DisplayMetrics, string> };

export function parseDisplayMetricsInput(input: unknown): DisplayMetricsInputParseResult {
  const parsed = displayMetricsSchema.safeParse(input);
  if (parsed.success) return { success: true, data: parsed.data };

  const errors = {
    uptime: invalidMessage("uptime"),
    avgPlayers: invalidMessage("avgPlayers"),
    peakPlayers: invalidMessage("peakPlayers"),
    playersCount: invalidMessage("playersCount"),
    lastCheck: invalidMessage("lastCheck"),
  } satisfies Record<keyof DisplayMetrics, string>;

  for (const option of DISPLAY_METRIC_OPTIONS) {
    const issue = parsed.error.issues.find((item) => item.path[0] === option.key);
    if (issue) errors[option.key] = issue.message || invalidMessage(option.key);
  }

  return { success: false, errors };
}

export type SubmissionContactModeInputParseResult =
  | { success: true; data: SubmissionContactMode }
  | { success: false; error: string };

export function parseSubmissionContactModeInput(
  input: unknown,
): SubmissionContactModeInputParseResult {
  if (input !== null && typeof input === "object" && !Array.isArray(input)) {
    const mode = (input as Record<string, unknown>).mode;
    if (isSubmissionContactMode(mode)) {
      return { success: true, data: mode };
    }
  }
  return { success: false, error: "Некорректное значение настройки «Почта в заявках»" };
}
