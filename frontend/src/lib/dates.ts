// Dates are shown as the server sends them, so no timezone can move a day.
export function formatDateRange(startDate: string, endDate: string): string {
  return startDate === endDate ? startDate : `${startDate} to ${endDate}`;
}

// For moments in time, such as when something happened. Unlike vacation dates,
// these are shown in the viewer's own timezone.
export function formatTime(timestamp: string): string {
  return new Date(timestamp).toLocaleString();
}
