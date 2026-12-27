import { todayLocal } from "./calendar";

// YYYY-MM-DD to DD/MM/YYYY. It only moves the text around, so no timezone can
// move a day.
export function formatDate(day: string): string {
  return day.split("-").reverse().join("/");
}

export function formatDateRange(startDate: string, endDate: string): string {
  return startDate === endDate
    ? formatDate(startDate)
    : `${formatDate(startDate)} to ${formatDate(endDate)}`;
}

// For moments in time, such as when something happened. Unlike vacation dates,
// these are shown in the viewer's own timezone, as DD/MM/YYYY HH:mm.
export function formatTime(timestamp: string): string {
  const moment = new Date(timestamp);
  const hours = String(moment.getHours()).padStart(2, "0");
  const minutes = String(moment.getMinutes()).padStart(2, "0");
  return `${formatDate(todayLocal(moment))} ${hours}:${minutes}`;
}
