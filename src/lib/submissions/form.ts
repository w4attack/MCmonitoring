import { parseResponseError } from "@/lib/http/parse-response-error";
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
  const parsed = parseResponseError(data);
  const fieldErrors: Record<string, string> = {};
  for (const [key, value] of Object.entries(parsed.errors)) {
    if (value.length > 0) fieldErrors[key] = value;
  }
  const hasFieldErrors = Object.keys(fieldErrors).length > 0;
  const message = parsed.error && parsed.error.length > 0 ? parsed.error : null;

  return {
    fieldErrors,
    formError: hasFieldErrors ? null : (message ?? SUBMISSION_FALLBACK_ERROR),
  };
}
