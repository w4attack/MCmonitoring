import type {
  ServerPageCheck,
  ServerPageRecord,
  ServerPageView,
} from "./types";

export const CHECK_UNAVAILABLE_NOTICE =
  "Проверка недоступна — показан последний известный статус.";

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function toValidDate(value: string | Date | null | undefined): Date | null {
  if (value === null || value === undefined) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatUtcDateTime(date: Date): string {
  return `${pad(date.getUTCDate())}.${pad(date.getUTCMonth() + 1)}.${date.getUTCFullYear()} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())} UTC`;
}

export function formatLastCheckTime(value: string | Date | null | undefined): string | null {
  const date = toValidDate(value);
  return date ? formatUtcDateTime(date) : null;
}

export function formatServerAddress(input: {
  edition: ServerPageRecord["edition"];
  ip: string;
  port: number;
}): string {
  if (input.edition === "java" && input.port === 25565) return input.ip;
  const host = input.ip.includes(":") && !input.ip.startsWith("[") ? `[${input.ip}]` : input.ip;
  return `${host}:${input.port}`;
}

export function getSafeServerLinks(input: {
  websiteUrl?: string | null;
  discordUrl?: string | null;
}): { websiteUrl: string | null; discordUrl: string | null } {
  const clean = (value: string | null | undefined): string | null => {
    if (!value) return null;
    const trimmed = value.trim();
    if (!trimmed) return null;
    try {
      const url = new URL(trimmed);
      if (url.protocol !== "http:" && url.protocol !== "https:") return null;
      return trimmed;
    } catch {
      return null;
    }
  };
  return {
    websiteUrl: clean(input.websiteUrl),
    discordUrl: clean(input.discordUrl),
  };
}

export function truncateMotd(
  motd: string | null | undefined,
  maxLength: number = 160,
): string | null {
  if (!motd) return null;
  const normalized = motd.replace(/\s+/g, " ").trim();
  if (!normalized) return null;
  if (normalized.length <= maxLength) return normalized;
  const limit = Math.max(1, maxLength);
  return `${normalized.slice(0, Math.max(0, limit - 1)).trimEnd()}…`;
}

function cleanOptionalText(value: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed || null;
}

export function buildServerPageView(
  server: ServerPageRecord,
  latestCheck: ServerPageCheck | null,
): ServerPageView {
  const checkDate = latestCheck ? toValidDate(latestCheck.checkedAt) : null;
  const hasCheck = Boolean(latestCheck && checkDate);
  const check = hasCheck && latestCheck ? latestCheck : null;
  const status = !check ? "unknown" : check.online ? "online" : "offline";
  const online = Boolean(check && check.online);

  return {
    id: server.id,
    slug: server.slug,
    name: server.name,
    description: server.description,
    edition: server.edition,
    tags: server.tags,
    verified: server.verified,
    featured: server.featured,
    status,
    waitingForFirstCheck: !hasCheck,
    checkNotice: check && !check.online ? CHECK_UNAVAILABLE_NOTICE : null,
    lastCheckAt: check && checkDate ? checkDate.toISOString() : null,
    playersOnline: online && check ? check.playersOnline : null,
    playersMax: online && check ? check.playersMax : null,
    version: online && check ? cleanOptionalText(check.version) : null,
    motd: online && check ? truncateMotd(check.motd) : null,
    latencyMs: online && check ? check.latencyMs : null,
    address: formatServerAddress({ edition: server.edition, ip: server.ip, port: server.port }),
    links: getSafeServerLinks({
      websiteUrl: server.websiteUrl,
      discordUrl: server.discordUrl,
    }),
  };
}
