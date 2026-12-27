import { describe, expect, it } from "vitest";
import { toRequestInput, validateRequestForm } from "@/lib/requestForm";

const form = { startDate: "2030-03-10", endDate: "2030-03-12", reason: "" };

describe("validateRequestForm", () => {
  it("accepts a range and a single day", () => {
    expect(validateRequestForm(form)).toEqual({});
    expect(validateRequestForm({ ...form, endDate: "2030-03-10" })).toEqual({});
  });

  it("requires both dates", () => {
    expect(
      Object.keys(
        validateRequestForm({ startDate: "", endDate: "", reason: "" }),
      ),
    ).toEqual(["startDate", "endDate"]);
  });

  it("refuses an end date before the start date", () => {
    expect(validateRequestForm({ ...form, endDate: "2030-03-09" })).toEqual({
      endDate: "End date must be on or after the start date",
    });
  });

  it("allows 500 characters of reason and refuses 501", () => {
    expect(validateRequestForm({ ...form, reason: "a".repeat(500) })).toEqual(
      {},
    );
    expect(
      validateRequestForm({ ...form, reason: "a".repeat(501) }).reason,
    ).toBeDefined();
  });
});

describe("toRequestInput", () => {
  it("keeps the date strings and trims the reason", () => {
    expect(toRequestInput({ ...form, reason: "  trip " })).toEqual({
      startDate: "2030-03-10",
      endDate: "2030-03-12",
      reason: "trip",
    });
    expect(toRequestInput({ ...form, reason: "   " }).reason).toBeNull();
  });
});
