import type { Metadata } from "next";
import type { ServerPageRecord } from "@/lib/server-page/types";
import { normalizeSiteUrl } from "./site-url";

const META_DESCRIPTION_LIMIT = 160;

export function truncateMetaText(text: string, maxLength = META_DESCRIPTION_LIMIT): string {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 1).trimEnd()}…`;
}

function editionLabel(edition: ServerPageRecord["edition"]): string {
  return edition === "bedrock" ? "Bedrock" : "Java";
}

export function buildServerMetaDescription(server: ServerPageRecord): string {
  const label = editionLabel(server.edition);
  const cleanDescription = server.description.replace(/\s+/g, " ").trim();
  return truncateMetaText(`${server.name} — ${label} Minecraft-сервер. ${cleanDescription}`);
}

export function buildServerMetadata(server: ServerPageRecord, siteUrl: string): Metadata {
  const baseUrl = normalizeSiteUrl(siteUrl);
  const label = editionLabel(server.edition);
  const title = `${server.name} — Minecraft ${label} сервер`;
  const socialTitle = `${title} — MCmonitoring`;
  const description = buildServerMetaDescription(server);
  const url = `${baseUrl}/server/${encodeURIComponent(server.slug)}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "ru_RU",
      siteName: "MCmonitoring",
      url,
      title: socialTitle,
      description,
    },
    twitter: {
      card: "summary",
      title: socialTitle,
      description,
    },
  };
}

export function buildMissingServerMetadata(reason: "not_found" | "unavailable"): Metadata {
  if (reason === "unavailable") {
    return {
      title: "Сервер временно недоступен",
      description: "Не удалось загрузить данные сервера. Попробуйте обновить страницу позже.",
      robots: { index: false, follow: false },
    };
  }
  return {
    title: "Сервер не найден",
    description: "Сервер не найден в каталоге или ещё не прошёл модерацию.",
    robots: { index: false, follow: false },
  };
}
