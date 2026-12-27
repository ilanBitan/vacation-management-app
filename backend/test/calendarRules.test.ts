import { describe, expect, it } from "vitest";
import {
  assertCalendarRange,
  canSeeReason,
} from "../src/rules/calendarRules.js";
import { countDays } from "../src/rules/dates.js";

const range = (startDate: string, endDate: string) => ({ startDate, endDate });

describe("countDays", () => {
  it.each([
    ["2099-03-10", "2099-03-10", 1],
    ["2099-03-30", "2099-04-02", 4],
    ["2098-12-31", "2099-01-01", 2],
    ["2096-02-28", "2096-03-01", 3],
    // A daylight saving change does not add or lose a day.
    ["2099-03-01", "2099-03-31", 31],
  ])("counts %s to %s as %i", (startDate, endDate, days) => {
    expect(countDays(range(startDate, endDate))).toBe(days);
  });
});

describe("assertCalendarRange", () => {
  it.each([
    ["2099-03-10", "2099-03-10"],
    ["2099-01-01", "2099-03-03"],
  ])("allows %s to %s", (startDate, endDate) => {
    expect(() => assertCalendarRange(range(startDate, endDate))).not.toThrow();
  });

  it.each([
    ["2099-01-01", "2099-03-04", "RANGE_TOO_LONG"],
    ["2099-03-11", "2099-03-10", "END_BEFORE_START"],
    ["2099-02-30", "2099-03-10", "INVALID_DATE"],
    ["2099-03-10", "soon", "INVALID_DATE"],
    ["0000-01-01", "0000-01-02", "INVALID_DATE"],
  ])("refuses %s to %s", (startDate, endDate, code) => {
    expect(() => assertCalendarRange(range(startDate, endDate))).toThrow(
      expect.objectContaining({ status: 400, code }),
    );
  });
});

describe("canSeeReason", () => {
  it.each([
    ["the owner", { id: "a", role: "REQUESTER" }, true],
    ["a validator", { id: "v", role: "VALIDATOR" }, true],
    ["a teammate", { id: "b", role: "REQUESTER" }, false],
  ])("answers for %s", (_who, viewer, allowed) => {
    expect(canSeeReason(viewer, "a")).toBe(allowed);
  });
});
