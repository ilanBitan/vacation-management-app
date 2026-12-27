import { addDays } from "./dates.js";
import type { DateRange } from "./vacationRules.js";

export type Balance = {
  year: number;
  allowance: number;
  used: number;
  pending: number;
  remaining: number;
};

type BookedRange = DateRange & { status: string };

const yearOf = (day: string) => Number(day.slice(0, 4));

export function yearsOf({ startDate, endDate }: DateRange): number[] {
  const first = yearOf(startDate);
  return Array.from(
    { length: yearOf(endDate) - first + 1 },
    (_, index) => first + index,
  );
}

// The days of the range that fall in the year and are not on the weekend.
// Public holidays are not counted.
export function workingDaysIn(
  { startDate, endDate }: DateRange,
  year: number,
  weekendDays: readonly number[],
): number {
  const firstOfYear = `${year}-01-01`;
  const lastOfYear = `${year}-12-31`;
  const last = endDate < lastOfYear ? endDate : lastOfYear;
  let count = 0;
  for (
    let day = startDate > firstOfYear ? startDate : firstOfYear;
    day <= last;
    day = addDays(day, 1)
  ) {
    if (!weekendDays.includes(new Date(`${day}T00:00:00Z`).getUTCDay())) {
      count++;
    }
  }
  return count;
}

// The same count for a whole range, also when it runs into another year.
export function workingDaysOf(
  range: DateRange,
  weekendDays: readonly number[],
): number {
  return yearsOf(range).reduce(
    (sum, year) => sum + workingDaysIn(range, year, weekendDays),
    0,
  );
}

export function balanceFor(
  year: number,
  allowance: number,
  requests: readonly BookedRange[],
  weekendDays: readonly number[],
): Balance {
  const daysWith = (status: string) =>
    requests
      .filter((request) => request.status === status)
      .reduce(
        (sum, request) => sum + workingDaysIn(request, year, weekendDays),
        0,
      );
  const used = daysWith("APPROVED");
  const pending = daysWith("PENDING");
  return {
    year,
    allowance,
    used,
    pending,
    remaining: allowance - used - pending,
  };
}
