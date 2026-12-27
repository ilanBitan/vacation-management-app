import { describe, expect, it } from "vitest";
import { buildCalendarFile } from "../src/rules/icsRules.js";

const vacation = {
  requestId: "abc",
  employeeName: "Dana",
  startDate: "2031-03-10",
  endDate: "2031-03-12",
  approvedAt: new Date("2031-01-02T03:04:05.678Z"),
};

describe("buildCalendarFile", () => {
  it("builds an all-day event with CRLF line endings", () => {
    expect(buildCalendarFile(vacation)).toBe(
      [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Vacation Management//EN",
        "BEGIN:VEVENT",
        "UID:abc@vacation-management",
        "DTSTAMP:20310102T030405Z",
        "DTSTART;VALUE=DATE:20310310",
        "DTEND;VALUE=DATE:20310313",
        "SUMMARY:Vacation: Dana",
        "END:VEVENT",
        "END:VCALENDAR",
        "",
      ].join("\r\n"),
    );
  });

  it.each([
    ["2031-03-10", "20310311"],
    ["2031-12-31", "20320101"],
    ["2032-02-28", "20320229"],
  ])("ends the day after %s", (endDate, exclusive) => {
    expect(
      buildCalendarFile({ ...vacation, startDate: endDate, endDate }),
    ).toContain(`DTEND;VALUE=DATE:${exclusive}\r\n`);
  });

  it("escapes characters that belong to the format", () => {
    const file = buildCalendarFile({
      ...vacation,
      employeeName: "Cohen, Dana; a\\b\r\nEND:VEVENT",
    });
    expect(file).toContain(
      "SUMMARY:Vacation: Cohen\\, Dana\\; a\\\\b\\nEND:VEVENT\r\n",
    );
  });
});
