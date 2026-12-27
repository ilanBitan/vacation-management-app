import type { DateRange } from "./vacationRules.js";

// Date math on YYYY-MM-DD strings. UTC is used only for the arithmetic: it has
// no daylight saving, so no timezone can move a day.
// How a date is written for people. The API and the database keep YYYY-MM-DD.
export function formatDate(day: string): string {
  return day.split("-").reverse().join("/");
}

export function addDays(day: string, count: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

// Calendar days with both ends included. UTC has no daylight saving, so every
// day is the same length and no timezone can move a date.
export function countDays({ startDate, endDate }: DateRange): number {
  const milliseconds = Date.parse(endDate) - Date.parse(startDate);
  return milliseconds / 86_400_000 + 1;
}
