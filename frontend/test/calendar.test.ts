import { describe, expect, it } from "vitest";
import {
  addMonths,
  itemsOnDay,
  monthWeeks,
  shiftDate,
  todayLocal,
  weekDays,
} from "@/lib/calendar";
import { parseCalendarQuery } from "@/lib/calendarQuery";

const edges = (day: string) => {
  const weeks = monthWeeks(day);
  return [weeks.length, weeks[0]![0], weeks.at(-1)![6]];
};

describe("month grid", () => {
  it("starts on the first when the month starts on Sunday", () => {
    expect(edges("2026-11-15")).toEqual([5, "2026-11-01", "2026-12-05"]);
  });

  it("has exactly four weeks for a February that fits", () => {
    expect(edges("2026-02-10")).toEqual([4, "2026-02-01", "2026-02-28"]);
  });

  it("includes 29 February in a leap year", () => {
    expect(edges("2028-02-01")).toEqual([5, "2028-01-30", "2028-03-04"]);
    expect(monthWeeks("2028-02-01").flat()).toContain("2028-02-29");
  });

  it("runs from December into January", () => {
    expect(edges("2026-12-27")).toEqual([5, "2026-11-29", "2027-01-02"]);
  });

  it("needs six weeks for a long month", () => {
    expect(edges("2026-08-01")).toEqual([6, "2026-07-26", "2026-09-05"]);
  });
});

describe("moving through dates", () => {
  it("shows a week that crosses a year", () => {
    expect(weekDays("2027-01-01")).toEqual([
      "2026-12-27",
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
  });

  it("steps across a year in both views", () => {
    expect(shiftDate("month", "2026-12-27", 1)).toBe("2027-01-01");
    expect(shiftDate("month", "2027-01-31", -1)).toBe("2026-12-01");
    expect(shiftDate("week", "2026-12-28", 1)).toBe("2027-01-04");
    expect(shiftDate("week", "2027-01-02", -1)).toBe("2026-12-26");
  });

  it("does not skip February from 31 January", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-01");
  });

  it("takes today from the local clock, late at night too", () => {
    expect(todayLocal(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
    expect(todayLocal(new Date(2026, 0, 5, 0, 1))).toBe("2026-01-05");
  });
});

describe("vacations on a day", () => {
  const items = [{ startDate: "2027-01-30", endDate: "2027-02-02" }];

  it.each([
    ["2027-01-29", 0],
    ["2027-01-30", 1],
    ["2027-02-01", 1],
    ["2027-02-02", 1],
    ["2027-02-03", 0],
  ])("on %s finds %i", (day, count) => {
    expect(itemsOnDay(items, day)).toHaveLength(count);
  });
});

describe("calendar URL", () => {
  const today = "2026-12-27";

  it("reads the view and the date", () => {
    expect(
      parseCalendarQuery({ view: "week", date: "2027-03-01" }, today),
    ).toEqual({ view: "week", date: "2027-03-01" });
  });

  it.each(["2027-02-30", "2027-13-01", "soon", "9999999-01-01", ""])(
    "falls back to today for %s",
    (date) => {
      expect(parseCalendarQuery({ view: "year", date }, today)).toEqual({
        view: "month",
        date: today,
      });
    },
  );
});
