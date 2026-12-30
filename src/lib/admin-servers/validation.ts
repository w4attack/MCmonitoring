import { z } from "zod";
import { parseServerForm } from "@/lib/validation/server-schema";
import type { AdminServerUpdateInput } from "./types";

const flagsSchema = z.object({
  featured: z.boolean({ error: "Некорректное значение флага «Рекомендуемый»" }),
  verified: z.boolean({ error: "Некорректное значение флага «Проверенный»" }),
});

const rejectReasonSchema = z.object({
  reason: z
    .string({ error: "Укажите причину отклонения" })
    .trim()
    .min(1, "Укажите причину отклонения")
    .max(300, "Причина отклонения: максимум 300 символов"),
});

export type AdminServerUpdateParseResult =
  | { success: true; data: AdminServerUpdateInput }
  | { success: false; errors: Record<string, string> };

export type FlagsParseResult =
  | { success: true; data: { featured: boolean; verified: boolean } }
  | { success: false; errors: Record<string, string> };

export type RejectReasonParseResult =
  | { success: true; data: { reason: string } }
  | { success: false; errors: { reason: string } };

export function parseFlagsInput(input: unknown): FlagsParseResult {
  const parsed = flagsSchema.safeParse(input);
  if (parsed.success) return { success: true, data: parsed.data };

  const errors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (field === "featured" && !errors.featured) errors.featured = issue.message;
    if (field === "verified" && !errors.verified) errors.verified = issue.message;
  }
  if (!errors.featured) errors.featured = "Некорректное значение флага «Рекомендуемый»";
  if (!errors.verified) errors.verified = "Некорректное значение флага «Проверенный»";
  return { success: false, errors };
}

export function parseAdminServerUpdateInput(input: unknown): AdminServerUpdateParseResult {
  const fields = parseServerForm(input, { contactEmailMode: "optional" });
  const flags = parseFlagsInput(input);
  if (!fields.success || !flags.success) {
    return {
      success: false,
      errors: {
        ...(fields.success ? {} : fields.errors),
        ...(flags.success ? {} : flags.errors),
      },
    };
  }
  return {
    success: true,
    data: { data: fields.data, featured: flags.data.featured, verified: flags.data.verified },
  };
}

export function parseRejectReasonInput(input: unknown): RejectReasonParseResult {
  const parsed = rejectReasonSchema.safeParse(input);
  if (parsed.success) return { success: true, data: parsed.data };
  return { success: false, errors: { reason: "Укажите причину отклонения" } };
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isServerId(value: string): boolean {
  return UUID_PATTERN.test(value);
}
