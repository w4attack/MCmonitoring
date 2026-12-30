import { z } from "zod";

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

const USERNAME_FORMAT_MESSAGE = "Юзернейм: от 3 до 20 символов, только латинские буквы, цифры и _";
const PASSWORD_LENGTH_MESSAGE = "Пароль: от 8 до 128 символов";
const REQUIRED_CURRENT_PASSWORD = "Введите текущий пароль";
const FORM_MESSAGE = "Проверьте правильность заполнения полей";

const usernameSchema = z
  .string({ error: USERNAME_FORMAT_MESSAGE })
  .trim()
  .min(USERNAME_MIN, USERNAME_FORMAT_MESSAGE)
  .max(USERNAME_MAX, USERNAME_FORMAT_MESSAGE)
  .regex(/^[A-Za-z0-9_]+$/, USERNAME_FORMAT_MESSAGE);

const newPasswordSchema = z
  .string({ error: PASSWORD_LENGTH_MESSAGE })
  .min(PASSWORD_MIN, PASSWORD_LENGTH_MESSAGE)
  .max(PASSWORD_MAX, PASSWORD_LENGTH_MESSAGE);

const registerSchema = z.object({
  username: usernameSchema,
  password: newPasswordSchema,
});

const loginSchema = z.object({
  username: usernameSchema,
  password: z
    .string({ error: "Введите пароль" })
    .min(1, "Введите пароль")
    .max(PASSWORD_MAX, PASSWORD_LENGTH_MESSAGE),
});

const passwordChangeSchema = z.object({
  currentPassword: z
    .string({ error: REQUIRED_CURRENT_PASSWORD })
    .min(1, REQUIRED_CURRENT_PASSWORD),
  newPassword: newPasswordSchema,
});

function isRecord(input: unknown): input is Record<string, unknown> {
  return input !== null && typeof input === "object" && !Array.isArray(input);
}

function collectFieldErrors(
  issues: { path: PropertyKey[]; message: string }[],
  fields: readonly string[],
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.length > 0 ? String(issue.path[0]) : "";
    if (fields.includes(key) && !errors[key]) errors[key] = issue.message;
  }
  return errors;
}

export type ParseRegisterInputResult =
  | { success: true; data: { username: string; usernameKey: string; password: string } }
  | { success: false; errors: { username?: string; password?: string } };

export function parseRegisterInput(input: unknown): ParseRegisterInputResult {
  if (!isRecord(input)) {
    return {
      success: false,
      errors: { username: USERNAME_FORMAT_MESSAGE, password: PASSWORD_LENGTH_MESSAGE },
    };
  }

  const parsed = registerSchema.safeParse(input);
  if (parsed.success) {
    const { username, password } = parsed.data;
    return { success: true, data: { username, usernameKey: username.toLowerCase(), password } };
  }

  const errors = collectFieldErrors(parsed.error.issues, ["username", "password"]) as {
    username?: string;
    password?: string;
  };
  if (Object.keys(errors).length === 0) {
    errors.username = USERNAME_FORMAT_MESSAGE;
    errors.password = PASSWORD_LENGTH_MESSAGE;
  }
  return { success: false, errors };
}

export type ParseLoginInputResult =
  | { success: true; data: { username: string; usernameKey: string; password: string } }
  | { success: false; errors: { username?: string; password?: string; form?: string } };

export function parseLoginInput(input: unknown): ParseLoginInputResult {
  if (!isRecord(input)) {
    return { success: false, errors: { form: FORM_MESSAGE } };
  }

  const parsed = loginSchema.safeParse(input);
  if (parsed.success) {
    const { username, password } = parsed.data;
    return { success: true, data: { username, usernameKey: username.toLowerCase(), password } };
  }

  const errors = collectFieldErrors(parsed.error.issues, ["username", "password"]) as {
    username?: string;
    password?: string;
  };
  if (!errors.username) errors.username = USERNAME_FORMAT_MESSAGE;
  if (!errors.password) errors.password = "Введите пароль";
  return { success: false, errors };
}

export type ParsePasswordChangeInputResult =
  | { success: true; data: { currentPassword: string; newPassword: string } }
  | { success: false; errors: { currentPassword?: string; newPassword?: string } };

export function parsePasswordChangeInput(input: unknown): ParsePasswordChangeInputResult {
  if (!isRecord(input)) {
    return {
      success: false,
      errors: { currentPassword: REQUIRED_CURRENT_PASSWORD, newPassword: PASSWORD_LENGTH_MESSAGE },
    };
  }

  const parsed = passwordChangeSchema.safeParse(input);
  if (parsed.success) {
    return {
      success: true,
      data: {
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
      },
    };
  }

  const errors = collectFieldErrors(parsed.error.issues, ["currentPassword", "newPassword"]) as {
    currentPassword?: string;
    newPassword?: string;
  };
  if (Object.keys(errors).length === 0) {
    errors.currentPassword = REQUIRED_CURRENT_PASSWORD;
    errors.newPassword = PASSWORD_LENGTH_MESSAGE;
  }
  return { success: false, errors };
}
