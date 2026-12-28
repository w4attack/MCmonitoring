import { z } from "zod";

const createApiKeySchema = z.object({
  label: z
    .string({ error: "Введите название ключа" })
    .trim()
    .min(1, "Введите название ключа")
    .max(100, "Название ключа: максимум 100 символов"),
});

export type CreateApiKeyParseResult =
  | { success: true; data: { label: string } }
  | { success: false; errors: { label: string } };

export function parseCreateApiKeyInput(input: unknown): CreateApiKeyParseResult {
  const parsed = createApiKeySchema.safeParse(input);
  if (parsed.success) return { success: true, data: parsed.data };
  const issue = parsed.error.issues.find((item) => item.path[0] === "label");
  return {
    success: false,
    errors: { label: issue?.message ?? "Введите название ключа" },
  };
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isApiKeyId(value: string): boolean {
  return UUID_PATTERN.test(value);
}
