import { AppError } from "../errors/AppError.js";
import {
  assertEndNotBeforeStart,
  assertRealDate,
  type DateRange,
} from "./vacationRules.js";

// Two months, which covers any month grid the page can show.
export const MAX_CALENDAR_DAYS = 62;

// Calendar days with both ends included. UTC has no daylight saving, so every
// day is the same length and no timezone can move a date.
export function countDays({ startDate, endDate }: DateRange): number {
  const milliseconds = Date.parse(endDate) - Date.parse(startDate);
  return milliseconds / 86_400_000 + 1;
}

export function assertCalendarRange(
  range: DateRange,
  maxDays = MAX_CALENDAR_DAYS,
): void {
  assertRealDate(range.startDate);
  assertRealDate(range.endDate);
  assertEndNotBeforeStart(range);
  if (countDays(range) > maxDays) {
    throw new AppError(
      400,
      "RANGE_TOO_LONG",
      `A date range can be at most ${maxDays} days`,
    );
  }
}

// A reason is private: only its owner and validators may read it.
export function canSeeReason(
  viewer: { id: string; role: string },
  ownerId: string,
): boolean {
  return viewer.role === "VALIDATOR" || viewer.id === ownerId;
}
