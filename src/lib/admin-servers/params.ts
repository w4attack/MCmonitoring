import {
  ADMIN_SERVER_STATUSES,
  type AdminServerFilter,
  type AdminServerStatus,
} from "./types";

export const ADMIN_SERVERS_PAGE_SIZE = 20;
const MAX_PAGE = 1_000_000;

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parsePage(raw: string | undefined): number {
  if (!raw || !/^\d+$/.test(raw)) return 1;
  const page = Number(raw);
  if (!Number.isSafeInteger(page) || page < 1) return 1;
  return Math.min(page, MAX_PAGE);
}

export function parseAdminServersSearchParams(
  input: Record<string, string | string[] | undefined>,
): { status: AdminServerFilter; page: number } {
  const rawStatus = firstValue(input.status);
  const status: AdminServerFilter = (ADMIN_SERVER_STATUSES as readonly string[]).includes(
    rawStatus ?? "",
  )
    ? (rawStatus as AdminServerStatus)
    : "all";
  return { status, page: parsePage(firstValue(input.page)) };
}

export function buildAdminServersHref(input: {
  status?: AdminServerFilter;
  page?: number;
}): string {
  const params = new URLSearchParams();
  if (input.status && input.status !== "all") params.set("status", input.status);
  if (input.page && input.page > 1) params.set("page", String(input.page));
  const query = params.toString();
  return query ? `/admin/servers?${query}` : "/admin/servers";
}

const STATUS_LABELS: Record<AdminServerStatus, string> = {
  pending: "Ожидает",
  approved: "Одобрен",
  rejected: "Отклонён",
};

export function getAdminStatusLabel(status: AdminServerStatus): string {
  return STATUS_LABELS[status];
}
