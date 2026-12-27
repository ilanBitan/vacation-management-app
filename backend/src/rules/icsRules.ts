import { AppError } from "../errors/AppError.js";
import { addDays } from "./dates.js";

export function assertApproved(status: string): void {
  if (status !== "APPROVED") {
    throw new AppError(
      409,
      "NOT_APPROVED",
      "Only an approved vacation can be exported",
    );
  }
}

// A backslash, semicolon, comma or line break would otherwise be read as part
// of the file format.
function escapeText(value: string): string {
  return value.replace(/[\\;,]/g, "\\$&").replace(/\r\n|\r|\n/g, "\\n");
}

const icsDate = (day: string) => day.replaceAll("-", "");

// An iCalendar file (RFC 5545) with one all-day event.
export function buildCalendarFile(vacation: {
  requestId: string;
  employeeName: string;
  startDate: string;
  endDate: string;
  approvedAt: Date;
}): string {
  const stamp = vacation.approvedAt.toISOString().replace(/[-:]|\.\d{3}/g, "");

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Vacation Management//EN",
    "BEGIN:VEVENT",
    // The same every time, so importing twice does not add a second event.
    `UID:${vacation.requestId}@vacation-management`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${icsDate(vacation.startDate)}`,
    // The end is exclusive in this format: the first day back at work.
    `DTEND;VALUE=DATE:${icsDate(addDays(vacation.endDate, 1))}`,
    `SUMMARY:${escapeText(`Vacation: ${vacation.employeeName}`)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map((line) => `${line}\r\n`).join("");
}
