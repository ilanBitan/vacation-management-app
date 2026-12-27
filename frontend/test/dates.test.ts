import { describe, expect, it } from "vitest";
import { formatDate, formatDateRange, formatTime } from "@/lib/dates";

describe("dates shown to users", () => {
  it("are written as DD/MM/YYYY", () => {
    expect(formatDate("2027-01-09")).toBe("09/01/2027");
    expect(formatDateRange("2027-01-09", "2027-01-09")).toBe("09/01/2027");
    expect(formatDateRange("2026-12-31", "2027-01-02")).toBe(
      "31/12/2026 to 02/01/2027",
    );
  });

  // Built from local parts, so the expected text holds in every timezone.
  it("show a moment as DD/MM/YYYY HH:mm in local time", () => {
    const moment = new Date(2027, 0, 2, 9, 5).toISOString();
    expect(formatTime(moment)).toBe("02/01/2027 09:05");
  });
});
