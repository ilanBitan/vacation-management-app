import { addDays } from "./dates.js";
import { rangesOverlap, type DateRange } from "./vacationRules.js";

export const SUGGESTION_WINDOW_DAYS = 14;
const MAX_SUGGESTIONS = 3;

export type Suggestion = DateRange & { away: number };

// The number of people away on the busiest day of the range. "others" holds at
// most one request per person and day, because a person's requests never
// overlap. The count only rises on a day when somebody's vacation starts, so
// those days and the first day are the only ones to look at.
export function busiestDayCount(
  { startDate, endDate }: DateRange,
  others: readonly DateRange[],
): number {
  const peakDays = [
    startDate,
    ...others
      .map((other) => other.startDate)
      .filter((day) => day > startDate && day <= endDate),
  ];
  return Math.max(
    ...peakDays.map(
      (day) =>
        others.filter((other) => other.startDate <= day && day <= other.endDate)
          .length,
    ),
  );
}

export function reachesTeamLimit(away: number, limit: number): boolean {
  return away >= limit;
}

// Ranges of the same length that are quieter than the chosen one. The quietest
// come first, then the ones closest to the chosen dates.
export function suggestRanges({
  chosen,
  others,
  mine,
  today,
}: {
  chosen: DateRange;
  others: readonly DateRange[];
  mine: readonly DateRange[];
  today: string;
}): Suggestion[] {
  const chosenAway = busiestDayCount(chosen, others);
  const found: (Suggestion & { distance: number })[] = [];

  for (
    let shift = -SUGGESTION_WINDOW_DAYS;
    shift <= SUGGESTION_WINDOW_DAYS;
    shift++
  ) {
    const range = {
      startDate: addDays(chosen.startDate, shift),
      endDate: addDays(chosen.endDate, shift),
    };
    const away = busiestDayCount(range, others);
    if (
      away < chosenAway &&
      range.startDate >= today &&
      !mine.some((own) => rangesOverlap(own, range))
    ) {
      found.push({ ...range, away, distance: Math.abs(shift) });
    }
  }

  return found
    .sort((a, b) => a.away - b.away || a.distance - b.distance)
    .slice(0, MAX_SUGGESTIONS)
    .map(({ startDate, endDate, away }) => ({ startDate, endDate, away }));
}
