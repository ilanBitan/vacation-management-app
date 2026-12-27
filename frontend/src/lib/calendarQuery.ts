import type { LocationQuery, LocationQueryRaw } from "vue-router";
import { addDays, type CalendarView } from "./calendar";

export type CalendarState = { view: CalendarView; date: string };

// Anyone can type a URL, so a date that does not exist is replaced by today.
function isDay(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^(19|2\d)\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value) &&
    addDays(value, 0) === value
  );
}

export function parseCalendarQuery(
  query: LocationQuery,
  today: string,
): CalendarState {
  return {
    view: query.view === "week" ? "week" : "month",
    date: isDay(query.date) ? query.date : today,
  };
}

export function toCalendarQuery({
  view,
  date,
}: CalendarState): LocationQueryRaw {
  return { view, date };
}
