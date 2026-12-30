import type { Edition } from "@/lib/validation/server-schema";

export interface AddServerFormValues {
  name: string;
  edition: Edition;
  ip: string;
  port: string;
  description: string;
  tags: string[];
  contactEmail: string;
  websiteUrl: string;
  discordUrl: string;
}

export const INITIAL_ADD_SERVER_FORM: AddServerFormValues = {
  name: "",
  edition: "java",
  ip: "",
  port: "",
  description: "",
  tags: [],
  contactEmail: "",
  websiteUrl: "",
  discordUrl: "",
};

export function toggleTag(tags: readonly string[], tag: string): string[] {
  return tags.includes(tag) ? tags.filter((item) => item !== tag) : [...tags, tag];
}

export type SubmissionPayload = Omit<AddServerFormValues, "contactEmail"> & {
  contactEmail?: string;
};

export function buildSubmissionPayload(
  values: AddServerFormValues,
  contactEmailMode: "required" | "optional" | "hidden" = "required",
): SubmissionPayload {
  const payload: SubmissionPayload = { ...values, tags: [...values.tags] };
  if (contactEmailMode === "hidden") {
    delete payload.contactEmail;
  }
  return payload;
}

export interface SubmissionErrorView {
  fieldErrors: Record<string, string>;
  formError: string | null;
}

export const SUBMISSION_FALLBACK_ERROR = "Не удалось отправить заявку. Попробуйте позже.";

export function parseSubmissionResponseError(
  data: unknown,
): SubmissionErrorView {
  const record =
    data !== null && typeof data === "object" && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : null;

  const fieldErrors: Record<string, string> = {};
  const rawErrors = record?.errors;
  if (rawErrors !== null && typeof rawErrors === "object" && !Array.isArray(rawErrors)) {
    for (const [key, value] of Object.entries(rawErrors)) {
      if (typeof value === "string" && value.length > 0) {
        fieldErrors[key] = value;
      }
    }
  }

  const message = typeof record?.error === "string" && record.error.length > 0
    ? record.error
    : null;
  const hasFieldErrors = Object.keys(fieldErrors).length > 0;

  return {
    fieldErrors,
    formError: hasFieldErrors ? null : (message ?? SUBMISSION_FALLBACK_ERROR),
  };
}
