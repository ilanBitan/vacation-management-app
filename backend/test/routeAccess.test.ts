import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { routeAccess } from "../src/auth/requestPipeline.js";

const yaml = readFileSync(resolve(__dirname, "../src/root.yaml"), "utf8");
const handlers = [...yaml.matchAll(/x-handler:\s*(\S+)/g)].map((m) => m[1]!);

describe("route access", () => {
  it("finds a handler for every route in root.yaml", () => {
    const operations = yaml.match(/^ {4}(get|post|put|delete):/gm) ?? [];
    expect(operations.length).toBeGreaterThan(0);
    expect(handlers).toHaveLength(operations.length);
  });

  it.each(handlers)("declares who may use %s", (handler) => {
    expect(routeAccess.has(handler)).toBe(true);
  });
});
