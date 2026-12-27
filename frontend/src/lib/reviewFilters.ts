import { STATUSES, type Status } from "@/api/types";

export const PAGE_SIZE = 10;
// The server refuses anything above this.
const MAX_PAGE = 1_000_000;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ReviewFilters = {
  status?: Status;
  userId?: string;
  page: number;
};

// The URL can be edited by hand, so values that make no sense are ignored.
export function parseReviewQuery(
  query: Record<string, unknown>,
): ReviewFilters {
  const { status, userId, page } = query;
  const pageNumber =
    typeof page === "string" && /^\d+$/.test(page) ? Number(page) : 1;

  return {
    status: STATUSES.find((known) => known === status),
    userId:
      typeof userId === "string" && UUID_PATTERN.test(userId)
        ? userId
        : undefined,
    page: pageNumber >= 1 && pageNumber <= MAX_PAGE ? pageNumber : 1,
  };
}

// Defaults are left out, to keep the URL short.
export function toReviewQuery({
  status,
  userId,
  page,
}: ReviewFilters): Record<string, string> {
  return {
    ...(status && { status }),
    ...(userId && { userId }),
    ...(page > 1 && { page: String(page) }),
  };
}

export function lastPage(total: number): number {
  return Math.max(1, Math.ceil(total / PAGE_SIZE));
}
