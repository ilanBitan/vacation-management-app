import { describe, expect, it } from "vitest";
import { AppError } from "../src/errors/AppError.js";
import {
  assertEndNotBeforeStart,
  assertOwner,
  assertPending,
  assertRealDate,
  assertRejectionComment,
  assertStartNotInPast,
  assertWithinDateLimits,
  rangesOverlap,
} from "../src/rules/vacationRules.js";

function expectRefusal(rule: () => void, status: number, code: string): void {
  let thrown: unknown;
  try {
    rule();
  } catch (error) {
    thrown = error;
  }
  expect(thrown).toBeInstanceOf(AppError);
  expect(thrown).toMatchObject({ status, code });
}

const range = (startDate: string, endDate: string) => ({ startDate, endDate });

describe("real date", () => {
  it.each(["2027-03-15", "2028-02-29", "2027-01-31", "2027-12-31"])(
    "allows %s",
    (value) => {
      expect(() => assertRealDate(value)).not.toThrow();
    },
  );

  it.each([
    "2027-02-30",
    "2027-02-29",
    "2027-04-31",
    "2027-13-01",
    "2027-00-10",
    "2027-1-05",
    "15/03/2027",
    "2027-03-15T10:00:00Z",
    "",
  ])("refuses '%s'", (value) => {
    expectRefusal(() => assertRealDate(value), 400, "INVALID_DATE");
  });
});

describe("end on or after start", () => {
  it.each([
    ["a one-day vacation", "2027-03-15", "2027-03-15"],
    ["a vacation across a month boundary", "2027-03-30", "2027-04-02"],
  ])("allows %s", (_name, start, end) => {
    expect(() => assertEndNotBeforeStart(range(start, end))).not.toThrow();
  });

  it("refuses an end one day before the start", () => {
    expectRefusal(
      () => assertEndNotBeforeStart(range("2027-04-01", "2027-03-31")),
      400,
      "END_BEFORE_START",
    );
  });
});

describe("start not in the past", () => {
  const today = "2027-03-01";

  it.each(["2027-03-01", "2027-03-02"])("allows %s", (start) => {
    expect(() => assertStartNotInPast(start, today)).not.toThrow();
  });

  it("refuses yesterday, across a month boundary", () => {
    expectRefusal(
      () => assertStartNotInPast("2027-02-28", today),
      400,
      "START_IN_PAST",
    );
  });
});

describe("owner", () => {
  it("allows the owner", () => {
    expect(() => assertOwner("user-1", "user-1")).not.toThrow();
  });

  it("refuses another user", () => {
    expectRefusal(() => assertOwner("user-1", "user-2"), 403, "NOT_OWNER");
  });
});

describe("pending", () => {
  it("allows a PENDING request", () => {
    expect(() => assertPending("PENDING")).not.toThrow();
  });

  it.each(["APPROVED", "REJECTED", "CANCELLED"])(
    "refuses a %s request",
    (status) => {
      expectRefusal(() => assertPending(status), 409, "NOT_PENDING");
    },
  );
});

describe("rejection comment", () => {
  it("allows a comment with text", () => {
    expect(() => assertRejectionComment("Release week")).not.toThrow();
  });

  it.each([undefined, null, "", "  \n\t "])("refuses %j", (comment) => {
    expectRefusal(
      () => assertRejectionComment(comment),
      400,
      "COMMENT_REQUIRED",
    );
  });
});

describe("overlap", () => {
  const existing = range("2027-03-10", "2027-03-15");

  it.each([
    ["the same range", "2027-03-10", "2027-03-15", true],
    ["one shared day at the start", "2027-03-05", "2027-03-10", true],
    ["one shared day at the end", "2027-03-15", "2027-03-20", true],
    ["a range inside", "2027-03-12", "2027-03-13", true],
    ["a range around", "2027-03-01", "2027-03-31", true],
    ["the adjacent days before", "2027-03-05", "2027-03-09", false],
    ["the adjacent days after", "2027-03-16", "2027-03-20", false],
  ])("%s", (_name, start, end, expected) => {
    expect(rangesOverlap(existing, range(start, end))).toBe(expected);
    expect(rangesOverlap(range(start, end), existing)).toBe(expected);
  });

  it("finds a shared day across a month boundary", () => {
    const crossing = range("2027-03-30", "2027-04-02");

    expect(rangesOverlap(crossing, range("2027-04-02", "2027-04-05"))).toBe(
      true,
    );
    expect(rangesOverlap(crossing, range("2027-04-03", "2027-04-05"))).toBe(
      false,
    );
  });
});

describe("date limits", () => {
  const today = "2030-06-15";

  it.each([
    ["366 days, over a leap day", "2031-06-15", "2032-06-14"],
    ["ending exactly two years from today", "2032-06-15", "2032-06-15"],
  ])("allows %s", (_name, start, end) => {
    expect(() =>
      assertWithinDateLimits(range(start, end), today),
    ).not.toThrow();
  });

  it.each([
    ["VACATION_TOO_LONG", "2031-06-14", "2032-06-14"],
    ["VACATION_TOO_LONG", "0001-01-01", "2030-06-15"],
    ["END_TOO_FAR", "2032-06-16", "2032-06-16"],
    ["END_TOO_FAR", "9999-12-31", "9999-12-31"],
  ])("refuses with %s: %s to %s", (code, start, end) => {
    expectRefusal(
      () => assertWithinDateLimits(range(start, end), today),
      400,
      code,
    );
  });

  it.each([
    ["2030-02-28", true],
    ["2030-03-01", false],
  ])("on 29 February, allows an end of %s: %s", (end, allowed) => {
    const check = () => assertWithinDateLimits(range(end, end), "2028-02-29");
    if (allowed) {
      expect(check).not.toThrow();
    } else {
      expectRefusal(check, 400, "END_TOO_FAR");
    }
  });
});
