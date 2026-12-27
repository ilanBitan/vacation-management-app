import { describe, expect, it } from "vitest";
import { lastPage, parseReviewQuery, toReviewQuery } from "@/lib/reviewFilters";

const userId = "3f2b8c1e-9a4d-4e6f-b1c2-7d8e9f0a1b2c";

describe("review filters", () => {
  it("reads the filters from the URL", () => {
    expect(parseReviewQuery({ status: "APPROVED", userId, page: "3" })).toEqual(
      { status: "APPROVED", userId, page: 3 },
    );
  });

  it.each(["0", "-1", "1.5", "abc", "1000001", ""])(
    "uses page 1 for %j",
    (page) => {
      expect(parseReviewQuery({ page }).page).toBe(1);
    },
  );

  it("ignores an unknown status and a malformed user id", () => {
    expect(parseReviewQuery({ status: "DONE", userId: "5" })).toEqual({
      status: undefined,
      userId: undefined,
      page: 1,
    });
  });

  it("leaves defaults out of the URL", () => {
    expect(toReviewQuery({ page: 1 })).toEqual({});
    expect(toReviewQuery({ status: "PENDING", userId, page: 2 })).toEqual({
      status: "PENDING",
      userId,
      page: "2",
    });
  });

  it.each([
    [0, 1],
    [10, 1],
    [11, 2],
  ])("%i results end on page %i", (total, page) => {
    expect(lastPage(total)).toBe(page);
  });
});
