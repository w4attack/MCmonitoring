export interface CatalogEmptyInput {
  total: number;
  hasFilters: boolean;
  page: number;
  totalPages: number;
}

export type CatalogEmptyActionKind = "add" | "reset" | "first-page";

export interface CatalogEmptyView {
  title: string;
  description: string;
  actionLabel: string;
  actionKind: CatalogEmptyActionKind;
}

export function getCatalogEmptyView(input: CatalogEmptyInput): CatalogEmptyView | null {
  const { total, hasFilters, page, totalPages } = input;

  if (total === 0) {
    if (!hasFilters) {
      return {
        title: "Пока нет серверов",
        description: "Как только первые серверы пройдут модерацию, они появятся в каталоге.",
        actionLabel: "Добавить сервер",
        actionKind: "add",
      };
    }
    return {
      title: "Серверы не найдены",
      description: "Попробуйте изменить поисковый запрос или сбросить фильтры.",
      actionLabel: "Сбросить фильтры",
      actionKind: "reset",
    };
  }

  if (page > totalPages) {
    return {
      title: "Страница не найдена",
      description: "Похоже, такой страницы в каталоге нет. Вернитесь на первую страницу.",
      actionLabel: "На первую страницу",
      actionKind: "first-page",
    };
  }

  return null;
}

export function formatPlayers(playersOnline: number | null, playersMax: number | null): string {
  if (playersOnline === null) return "—";
  return playersMax === null ? String(playersOnline) : `${playersOnline} / ${playersMax}`;
}
