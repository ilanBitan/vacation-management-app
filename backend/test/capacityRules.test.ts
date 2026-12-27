import { describe, expect, it } from "vitest";
import {
  busiestDayCount,
  reachesTeamLimit,
  suggestRanges,
} from "../src/rules/capacityRules.js";

const range = (startDate: string, endDate: string) => ({ startDate, endDate });
const chosen = range("2031-03-10", "2031-03-12");

describe("busiestDayCount", () => {
  it("is 0 when nobody is away", () => {
    expect(busiestDayCount(chosen, [])).toBe(0);
    expect(
      busiestDayCount(chosen, [
        range("2031-03-07", "2031-03-09"),
        range("2031-03-13", "2031-03-14"),
      ]),
    ).toBe(0);
  });

  it("counts a single shared day at either end", () => {
    expect(busiestDayCount(chosen, [range("2031-03-08", "2031-03-10")])).toBe(
      1,
    );
    expect(busiestDayCount(chosen, [range("2031-03-12", "2031-03-20")])).toBe(
      1,
    );
  });

  it("takes the busiest day, not the number of people in the range", () => {
    expect(
      busiestDayCount(chosen, [
        range("2031-03-10", "2031-03-10"),
        range("2031-03-12", "2031-03-12"),
      ]),
    ).toBe(1);
  });

  it("finds a peak in the middle of the range", () => {
    expect(
      busiestDayCount(chosen, [
        range("2031-03-01", "2031-03-11"),
        range("2031-03-11", "2031-03-30"),
      ]),
    ).toBe(2);
  });
});

describe("reachesTeamLimit", () => {
  it("warns exactly at the limit and not below it", () => {
    expect(reachesTeamLimit(1, 2)).toBe(false);
    expect(reachesTeamLimit(2, 2)).toBe(true);
    expect(reachesTeamLimit(3, 2)).toBe(true);
  });
});

// Friday and Saturday.
const weekendDays = [5, 6];

describe("suggestRanges", () => {
  const busy = [range("2031-03-10", "2031-03-12")];
  const suggest = (mine = [] as typeof busy, today = "2031-01-01") =>
    suggestRanges({ chosen, others: busy, mine, today, weekendDays });

  it("offers the closest quieter ranges with as many working days", () => {
    expect(suggest()).toEqual([
      { ...range("2031-03-04", "2031-03-06"), away: 0 },
      { ...range("2031-03-16", "2031-03-18"), away: 0 },
      { ...range("2031-03-03", "2031-03-05"), away: 0 },
    ]);
  });

  it("never offers an end more than two years from today", () => {
    expect(suggest([], "2029-03-12").map((found) => found.startDate)).toEqual([
      "2031-03-04",
      "2031-03-03",
      "2031-03-02",
    ]);
  });

  // 8 and 9 January 2027 are a Friday and a Saturday, 10 January a Sunday.
  it("never offers a weekend day instead of a working day", () => {
    const day = range("2027-01-10", "2027-01-10");
    const found = suggestRanges({
      chosen: day,
      others: [day],
      mine: [],
      today: "2027-01-01",
      weekendDays,
    });
    expect(found.map((suggestion) => suggestion.startDate)).toEqual([
      "2027-01-11",
      "2027-01-12",
      "2027-01-07",
    ]);
  });

  it("never starts before today, and allows today", () => {
    expect(suggest([], "2031-03-16").map((found) => found.startDate)).toEqual([
      "2031-03-16",
      "2031-03-17",
      "2031-03-18",
    ]);
  });

  it("skips dates that overlap my own requests", () => {
    const mine = [range("2031-03-01", "2031-03-09")];
    expect(suggest(mine).map((found) => found.startDate)).toEqual([
      "2031-03-16",
      "2031-03-17",
      "2031-03-18",
    ]);
  });

  it("looks no further than 14 days away", () => {
    const longAbsence = [range("2031-02-01", "2031-03-23")];
    const found = (others: typeof busy) =>
      suggestRanges({
        chosen,
        others,
        mine: [],
        today: "2031-03-10",
        weekendDays,
      });

    // Starting on 24 March is exactly 14 days later.
    expect(found(longAbsence)).toEqual([
      { ...range("2031-03-24", "2031-03-26"), away: 0 },
    ]);
    expect(found([range("2031-02-01", "2031-03-24")])).toEqual([]);
  });

  it("offers nothing when nobody is away", () => {
    expect(
      suggestRanges({
        chosen,
        others: [],
        mine: [],
        today: "2031-01-01",
        weekendDays,
      }),
    ).toEqual([]);
  });
});
