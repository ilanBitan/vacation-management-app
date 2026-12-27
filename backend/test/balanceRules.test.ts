import { describe, expect, it } from "vitest";
import {
  balanceFor,
  workingDaysIn,
  yearsOf,
} from "../src/rules/balanceRules.js";

const FRI_SAT = [5, 6];
const range = (startDate: string, endDate: string) => ({ startDate, endDate });

// 2031-01-01 is a Wednesday, so 3 and 4 January are Friday and Saturday.
describe("workingDaysIn", () => {
  const count = (start: string, end: string, weekend = FRI_SAT) =>
    workingDaysIn(range(start, end), 2031, weekend);

  it("counts a working day and skips the weekend", () => {
    expect(count("2031-01-02", "2031-01-02")).toBe(1);
    expect(count("2031-01-05", "2031-01-11")).toBe(5);
  });

  it("costs nothing for a weekend-only vacation", () => {
    expect(count("2031-01-03", "2031-01-04")).toBe(0);
  });

  it("follows the weekend setting", () => {
    expect(count("2031-01-03", "2031-01-04", [0, 6])).toBe(1);
  });

  it("splits a vacation that crosses the year", () => {
    const crossing = range("2030-12-29", "2031-01-02");

    expect(yearsOf(crossing)).toEqual([2030, 2031]);
    // Sunday to Tuesday in 2030, Wednesday and Thursday in 2031.
    expect(workingDaysIn(crossing, 2030, FRI_SAT)).toBe(3);
    expect(workingDaysIn(crossing, 2031, FRI_SAT)).toBe(2);
    expect(workingDaysIn(crossing, 2032, FRI_SAT)).toBe(0);
  });
});

describe("balanceFor", () => {
  it("separates used from pending and ignores refused requests", () => {
    const week = range("2031-01-05", "2031-01-09");
    const requests = [
      { ...week, status: "APPROVED" },
      { ...range("2031-01-12", "2031-01-13"), status: "PENDING" },
      { ...week, status: "REJECTED" },
      { ...week, status: "CANCELLED" },
    ];

    expect(balanceFor(2031, 20, requests, FRI_SAT)).toEqual({
      year: 2031,
      allowance: 20,
      used: 5,
      pending: 2,
      remaining: 13,
    });
  });

  it("goes below zero when more is booked than allowed", () => {
    const requests = [
      { ...range("2031-01-05", "2031-01-09"), status: "APPROVED" },
    ];
    expect(balanceFor(2031, 3, requests, FRI_SAT).remaining).toBe(-2);
  });
});
