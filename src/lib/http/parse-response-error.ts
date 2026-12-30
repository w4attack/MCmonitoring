export interface ParsedResponseError {
  error: string | null;
  errors: Record<string, string>;
}

export function parseResponseError(data: unknown): ParsedResponseError {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { error: null, errors: {} };
  }
  const record = data as Record<string, unknown>;
  const error = typeof record.error === "string" ? record.error : null;
  const errors: Record<string, string> = {};
  if (record.errors && typeof record.errors === "object" && !Array.isArray(record.errors)) {
    for (const [key, value] of Object.entries(record.errors as Record<string, unknown>)) {
      if (typeof value === "string") errors[key] = value;
    }
  }
  return { error, errors };
}
