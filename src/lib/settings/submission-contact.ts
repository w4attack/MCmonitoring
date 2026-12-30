export const SUBMISSION_CONTACT_MODES = ["optional", "hidden", "required"] as const;

export type SubmissionContactMode = (typeof SUBMISSION_CONTACT_MODES)[number];

export const DEFAULT_SUBMISSION_CONTACT_MODE: SubmissionContactMode = "optional";

export const SUBMISSION_CONTACT_OPTIONS = [
  {
    mode: "optional",
    label: "Показывать поле, необязательно",
    description:
      "Зарегистрированные пользователи видят поле почты, но могут оставить его пустым.",
  },
  {
    mode: "hidden",
    label: "Скрыть поле",
    description:
      "Поле почты не показывается зарегистрированным пользователям, почта не сохраняется.",
  },
  {
    mode: "required",
    label: "Показывать поле, обязательно",
    description:
      "Зарегистрированные пользователи видят поле почты и должны указать корректный адрес.",
  },
] as const satisfies readonly { mode: SubmissionContactMode; label: string; description: string }[];

export function isSubmissionContactMode(value: unknown): value is SubmissionContactMode {
  return (
    typeof value === "string" &&
    (SUBMISSION_CONTACT_MODES as readonly string[]).includes(value)
  );
}

export function parseSubmissionContactMode(value: unknown): SubmissionContactMode {
  return isSubmissionContactMode(value) ? value : DEFAULT_SUBMISSION_CONTACT_MODE;
}
