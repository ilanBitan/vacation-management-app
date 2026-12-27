import { api } from "./client";
import type { CalendarItem } from "./types";

export async function fetchCalendar(
  from: string,
  to: string,
): Promise<CalendarItem[]> {
  const { data } = await api.get<{ items: CalendarItem[] }>("/calendar", {
    params: { from, to },
  });
  return data.items;
}
