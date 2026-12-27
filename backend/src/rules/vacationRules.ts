import { AppError } from "../errors/AppError.js";
import { countDays } from "./dates.js";

export const MAX_VACATION_DAYS = 366;
const MAX_YEARS_AHEAD = 2;

// Dates are YYYY-MM-DD strings, so comparing them as text compares them as dates.
export interface DateRange {
  startDate: string;
  endDate: string;
}

export function assertRealDate(value: string): void {
  // UTC is used only to check the calendar: JavaScript turns 02-30 into 03-02,
  // so a date that does not exist comes back as a different string.
  const parsed = new Date(`${value}T00:00:00Z`);
  const isReal =
    /^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().startsWith(value);

  if (!isReal) {
    throw new AppError(
      400,
      "INVALID_DATE",
      "Dates must be real dates in YYYY-MM-DD format",
    );
  }
}

export function assertEndNotBeforeStart({
  startDate,
  endDate,
}: DateRange): void {
  if (endDate < startDate) {
    throw new AppError(
      400,
      "END_BEFORE_START",
      "End date must be on or after the start date",
    );
  }
}

export function assertStartNotInPast(startDate: string, today: string): void {
  if (startDate < today) {
    throw new AppError(
      400,
      "START_IN_PAST",
      "Start date cannot be in the past",
    );
  }
}

// The same day and month, two years later. It is only compared as text, so
// 29 February needs no special case.
export function latestEndDate(today: string): string {
  return `${Number(today.slice(0, 4)) + MAX_YEARS_AHEAD}${today.slice(4)}`;
}

// Also keeps every day-by-day count short, so call it before one.
export function assertWithinDateLimits(range: DateRange, today: string): void {
  if (countDays(range) > MAX_VACATION_DAYS) {
    throw new AppError(
      400,
      "VACATION_TOO_LONG",
      `A vacation can be at most ${MAX_VACATION_DAYS} days long`,
    );
  }
  if (range.endDate > latestEndDate(today)) {
    throw new AppError(
      400,
      "END_TOO_FAR",
      `End date can be at most ${MAX_YEARS_AHEAD} years from today`,
    );
  }
}

export function assertOwner(ownerId: string, userId: string): void {
  if (ownerId !== userId) {
    throw new AppError(
      403,
      "NOT_OWNER",
      "Only the owner can change this request",
    );
  }
}

// Who may look at the details of one request.
export function assertOwnerOrValidator(
  viewer: { id: string; role: string },
  ownerId: string,
): void {
  if (viewer.role !== "VALIDATOR" && viewer.id !== ownerId) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Only the owner or a validator may see this",
    );
  }
}

export function notPendingError(): AppError {
  return new AppError(409, "NOT_PENDING", "The request is no longer pending");
}

// The employee edited the dates after the validator loaded them.
export function requestChangedError(): AppError {
  return new AppError(
    409,
    "REQUEST_CHANGED",
    "The employee changed the dates of this request. Check the new dates and decide again.",
  );
}

export function assertPending(status: string): void {
  if (status !== "PENDING") {
    throw notPendingError();
  }
}

export function assertRejectionComment(
  comment: string | null | undefined,
): void {
  if (!comment?.trim()) {
    throw new AppError(400, "COMMENT_REQUIRED", "A rejection needs a comment");
  }
}

// Both ends are inclusive, so ranges that share a single day overlap.
export function rangesOverlap(first: DateRange, second: DateRange): boolean {
  return first.startDate <= second.endDate && second.startDate <= first.endDate;
}
