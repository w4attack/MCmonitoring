import type { DisplayMetrics } from "@/lib/settings/display-metrics";
import type { CatalogServerCardData } from "./types";

export interface CatalogSummary {
  total: number;
  online: number;
  playersOnline: number | null;
}

export function buildCatalogSummary(
  cards: CatalogServerCardData[],
  displayMetrics: DisplayMetrics,
): CatalogSummary {
  let online = 0;
  let players = 0;
  let hasPlayers = false;

  for (const card of cards) {
    if (card.status === "online") online += 1;
    if (displayMetrics.playersCount && typeof card.playersOnline === "number") {
      players += card.playersOnline;
      hasPlayers = true;
    }
  }

  return {
    total: cards.length,
    online,
    playersOnline: hasPlayers ? players : null,
  };
}
