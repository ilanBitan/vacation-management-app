// Dates are shown as the server sends them, so no timezone can move a day.
export function formatDateRange(startDate: string, endDate: string): string {
  return startDate === endDate ? startDate : `${startDate} to ${endDate}`;
}
