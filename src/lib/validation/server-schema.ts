import { z } from "zod";

export const EDITIONS = ["java", "bedrock"] as const;
export type Edition = (typeof EDITIONS)[number];

export const ALLOWED_TAGS = [
  "Выживание",
  "PvP",
  "Мини-игры",
  "Креатив",
  "Анархия",
  "Моды",
  "Ролевые",
  "Технические",
] as const;
export type ServerTag = (typeof ALLOWED_TAGS)[number];

export interface NormalizedServerInput {
  name: string;
  ip: string;
  port: number;
  edition: Edition;
  description: string;
  tags: string[];
  contactEmail: string | null;
  websiteUrl?: string;
  discordUrl?: string;
}

export type ContactEmailMode = "required" | "optional" | "hidden";

export interface ParseServerFormOptions {
  contactEmailMode?: ContactEmailMode;
}

export type ParseServerFormResult =
  | { success: true; data: NormalizedServerInput }
  | { success: false; errors: Record<string, string> };

export type ParseApiListParamsResult =
  | { success: true; data: { limit: number; offset: number } }
  | { success: false; error: string };

export function defaultPort(edition: Edition): number {
  return edition === "bedrock" ? 19132 : 25565;
}

function isValidIPv4(host: string): boolean {
  const parts = host.split(".");
  if (parts.length !== 4) return false;
  return parts.every((part) => {
    if (!/^\d{1,3}$/.test(part)) return false;
    if (part.length > 1 && part.startsWith("0")) return false;
    const n = Number(part);
    return n >= 0 && n <= 255;
  });
}

function isValidIPv6(host: string): boolean {
  if (!host.includes(":") || !/^[0-9a-f:.]+$/i.test(host)) return false;
  try {
    new URL(`http://[${host}]/`);
    return true;
  } catch {
    return false;
  }
}

function isValidHostname(host: string): boolean {
  if (host.length < 1 || host.length > 253) return false;
  if (host.startsWith(".") || host.endsWith(".")) return false;
  return host.split(".").every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label));
}

export function isValidHost(host: string): boolean {
  if (!host || /[\s/\\?#@]/.test(host) || host.includes("://")) return false;
  if (isValidIPv4(host)) return true;
  if (isValidIPv6(host)) return true;
  return isValidHostname(host);
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

const optionalUrlSchema = z
  .string()
  .trim()
  .max(1000, "Ссылка: максимум 1000 символов")
  .optional()
  .transform((v) => (v === undefined || v === "" ? undefined : v))
  .refine((v) => v === undefined || isHttpUrl(v), "Некорректная ссылка (нужен http:// или https://)");

const requiredContactEmailSchema = z
  .string({ error: "Укажите email" })
  .trim()
  .toLowerCase()
  .max(254, "Email: максимум 254 символа")
  .refine(isValidEmail, "Некорректный email");

const optionalContactEmailSchema = z
  .string({ error: "Некорректный email" })
  .trim()
  .toLowerCase()
  .max(254, "Email: максимум 254 символа")
  .nullable()
  .optional()
  .transform((value) => (value === undefined || value === null || value === "" ? null : value))
  .refine((value) => value === null || isValidEmail(value), "Некорректный email");

function createServerSchema(contactEmailMode: ContactEmailMode) {
  return z.object({
    name: z
      .string({ error: "Укажите название сервера" })
      .trim()
      .min(2, "Название: минимум 2 символа")
      .max(40, "Название: максимум 40 символов"),
    ip: z
      .string({ error: "Укажите IP или домен" })
      .trim()
      .toLowerCase()
      .refine(isValidHost, "Некорректный IP или домен"),
    port: z.preprocess(
      (value) => {
        if (typeof value === "number") return value;
        if (typeof value === "string") {
          const trimmed = value.trim();
          if (/^\d+$/.test(trimmed)) return Number(trimmed);
        }
        return value;
      },
      z
        .number({ error: "Порт должен быть числом" })
        .int("Порт должен быть целым числом")
        .min(1, "Порт от 1 до 65535")
        .max(65535, "Порт от 1 до 65535"),
    ),
    edition: z.enum(EDITIONS, { error: "Выберите издание: Java или Bedrock" }),
    description: z
      .string({ error: "Добавьте описание" })
      .trim()
      .min(10, "Описание: минимум 10 символов")
      .max(500, "Описание: максимум 500 символов"),
    tags: z
      .array(z.string(), { error: "Выберите хотя бы один жанр" })
      .min(1, "Выберите хотя бы один жанр")
      .max(5, "Максимум 5 жанров")
      .refine(
        (tags) => tags.every((tag) => (ALLOWED_TAGS as readonly string[]).includes(tag)),
        "Неизвестный жанр",
      ),
    contactEmail:
      contactEmailMode === "required" ? requiredContactEmailSchema : optionalContactEmailSchema,
    websiteUrl: optionalUrlSchema,
    discordUrl: optionalUrlSchema,
  });
}

export function parseServerForm(
  input: unknown,
  options: ParseServerFormOptions = {},
): ParseServerFormResult {
  const contactEmailMode = options.contactEmailMode ?? "required";
  const raw: Record<string, unknown> =
    input !== null && typeof input === "object"
      ? { ...(input as Record<string, unknown>) }
      : {};

  if (contactEmailMode === "hidden") {
    delete raw.contactEmail;
  }

  const portMissing =
    raw.port === undefined ||
    raw.port === null ||
    (typeof raw.port === "string" && raw.port.trim() === "");
  if (portMissing && (raw.edition === "java" || raw.edition === "bedrock")) {
    raw.port = defaultPort(raw.edition);
  }

  const parsed = createServerSchema(contactEmailMode).safeParse(raw);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.length > 0 ? String(issue.path[0]) : "form";
      if (!errors[key]) errors[key] = issue.message;
    }
    return { success: false, errors };
  }

  return { success: true, data: parsed.data };
}

const TRANSLIT: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ё: "e",
  ж: "zh",
  з: "z",
  и: "i",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "h",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "sch",
  ъ: "",
  ы: "y",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
  і: "i",
  ї: "i",
  є: "ye",
  ґ: "g",
};

export function slugify(name: string): string {
  const transliterated = Array.from(name.toLowerCase())
    .map((ch) => TRANSLIT[ch] ?? ch)
    .join("");
  const slug = transliterated
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return slug || "server";
}

export function uniqueSlug(name: string, isTaken: (slug: string) => boolean): string {
  const base = slugify(name);
  if (!isTaken(base)) return base;
  for (let i = 2; i < 10000; i += 1) {
    const candidate = `${base}-${i}`;
    if (!isTaken(candidate)) return candidate;
  }
  return `${base}-${Date.now()}`;
}

export function parseApiListParams(params: URLSearchParams): ParseApiListParamsResult {
  const rawLimit = params.get("limit");
  const rawOffset = params.get("offset");

  let limit = 50;
  if (rawLimit !== null) {
    if (!/^\d+$/.test(rawLimit)) {
      return { success: false, error: "Параметр limit должен быть целым числом от 1 до 100" };
    }
    limit = Number(rawLimit);
    if (limit < 1 || limit > 100) {
      return { success: false, error: "Параметр limit должен быть от 1 до 100" };
    }
  }

  let offset = 0;
  if (rawOffset !== null) {
    if (!/^\d+$/.test(rawOffset)) {
      return { success: false, error: "Параметр offset должен быть целым числом >= 0" };
    }
    offset = Number(rawOffset);
    if (!Number.isSafeInteger(offset)) {
      return { success: false, error: "Параметр offset слишком большой" };
    }
  }

  return { success: true, data: { limit, offset } };
}
