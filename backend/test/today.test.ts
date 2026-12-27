import { describe, expect, it } from "vitest";
import { today } from "../src/config/today.js";

describe("today", () => {
  // 22:30 UTC on 31 March is already 1 April in Jerusalem.
  const lateEvening = new Date("2027-03-31T22:30:00Z");

  it("returns the date of the given timezone", () => {
    expect(today("UTC", lateEvening)).toBe("2027-03-31");
    expect(today("Asia/Jerusalem", lateEvening)).toBe("2027-04-01");
  });

  it("pads month and day with zeros", () => {
    expect(today("UTC", new Date("2027-01-05T12:00:00Z"))).toBe("2027-01-05");
  });

  it("uses the current time by default", () => {
    const before = today("UTC", new Date());
    const result = today("UTC");
    const after = today("UTC", new Date());

    expect([before, after]).toContain(result);
  });
});
