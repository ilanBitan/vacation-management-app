import { describe, expect, it } from "vitest";
import { safeRedirect } from "@/router/paths";

describe("safeRedirect", () => {
  it.each(["/calendar", "/review?status=PENDING&page=2"])(
    "accepts the internal path %s",
    (path) => {
      expect(safeRedirect(path)).toBe(path);
    },
  );

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "calendar",
    "javascript:alert(1)",
    "/login?redirect=/calendar",
    "",
    undefined,
    ["/calendar"],
  ])("refuses %j", (value) => {
    expect(safeRedirect(value)).toBeUndefined();
  });
});
