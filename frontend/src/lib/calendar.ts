// Date math on YYYY-MM-DD strings. UTC is used only for the arithmetic: it has
// no daylight saving, so no timezone can move a day.
export type CalendarView = "month" | "week";

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const toDate = (day: string) => new Date(`${day}T00:00:00Z`);
const toDay = (date: Date) => date.toISOString().slice(0, 10);

// The one place that reads the browser's local date.
export function todayLocal(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const date = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${date}`;
}

export function addDays(day: string, count: number): string {
  const date = toDate(day);
  date.setUTCDate(date.getUTCDate() + count);
  return toDay(date);
}

// Returns the first day of the month, so that 31 January cannot skip February.
export function addMonths(day: string, count: number): string {
  const date = toDate(`${day.slice(0, 7)}-01`);
  date.setUTCMonth(date.getUTCMonth() + count);
  return toDay(date);
}

export const weekdayOf = (day: string) => toDate(day).getUTCDay();

// Seven days, starting on Sunday.
export function weekDays(day: string): string[] {
  const sunday = addDays(day, -weekdayOf(day));
  return Array.from({ length: 7 }, (_, index) => addDays(sunday, index));
}

// Every week that has a day of the month, including neighboring days.
export function monthWeeks(day: string): string[][] {
  const lastDay = addDays(addMonths(day, 1), -1);
  const weeks = [weekDays(addMonths(day, 0))];
  while (weeks.at(-1)![6]! < lastDay) {
    weeks.push(weekDays(addDays(weeks.at(-1)![6]!, 1)));
  }
  return weeks;
}

export function shiftDate(
  view: CalendarView,
  day: string,
  direction: 1 | -1,
): string {
  return view === "month"
    ? addMonths(day, direction)
    : addDays(day, 7 * direction);
}

export const monthTitle = (day: string) =>
  `${MONTHS[Number(day.slice(5, 7)) - 1]} ${day.slice(0, 4)}`;

export const shortDay = (day: string) =>
  `${WEEKDAYS[weekdayOf(day)]} ${Number(day.slice(8))} ${MONTHS[
    Number(day.slice(5, 7)) - 1
  ]!.slice(0, 3)}`;

export function itemsOnDay<T extends { startDate: string; endDate: string }>(
  items: readonly T[],
  day: string,
): T[] {
  return items.filter((item) => item.startDate <= day && day <= item.endDate);
}
