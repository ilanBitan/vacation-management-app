// Date math on YYYY-MM-DD strings. UTC is used only for the arithmetic: it has
// no daylight saving, so no timezone can move a day.
export function addDays(day: string, count: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}
