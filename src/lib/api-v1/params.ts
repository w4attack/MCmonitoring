export interface ApiPagination {
  limit: number;
  offset: number;
}

export interface ApiPaginationErrors {
  limit?: string;
  offset?: string;
}

export type ParsePaginationResult =
  | { ok: true; value: ApiPagination }
  | { ok: false; errors: ApiPaginationErrors };

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;
const LIMIT_ERROR = "Параметр limit должен быть целым числом от 1 до 100.";
const OFFSET_ERROR = "Параметр offset должен быть целым числом не меньше 0.";

function parseNonNegativeInteger(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value)) return null;
  return value;
}

export function parsePagination(params: URLSearchParams): ParsePaginationResult {
  const errors: ApiPaginationErrors = {};

  let limit = DEFAULT_LIMIT;
  const rawLimit = params.get("limit");
  if (rawLimit !== null) {
    const parsed = parseNonNegativeInteger(rawLimit);
    if (parsed === null || parsed < 1 || parsed > MAX_LIMIT) {
      errors.limit = LIMIT_ERROR;
    } else {
      limit = parsed;
    }
  }

  let offset = 0;
  const rawOffset = params.get("offset");
  if (rawOffset !== null) {
    const parsed = parseNonNegativeInteger(rawOffset);
    if (parsed === null) {
      errors.offset = OFFSET_ERROR;
    } else {
      offset = parsed;
    }
  }

  if (errors.limit || errors.offset) {
    return { ok: false, errors };
  }
  return { ok: true, value: { limit, offset } };
}
