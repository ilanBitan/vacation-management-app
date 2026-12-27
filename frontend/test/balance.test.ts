import { describe, expect, it } from "vitest";
import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import type { YearCost } from "@/api/types";
import CostNotice from "@/components/CostNotice.vue";

const render = (years: YearCost[]) =>
  renderToString(createSSRApp(CostNotice, { years }));

describe("CostNotice", () => {
  it("shows the cost of each year without a warning", async () => {
    const html = await render([
      { year: 2030, days: 3, remaining: 10, overBalance: false },
      { year: 2031, days: 1, remaining: 20, overBalance: false },
    ]);
    expect(html).toContain("2030");
    expect(html).toContain("2031");
    expect(html).not.toContain("Warning");
  });

  it("warns in words, not only in color, when over the balance", async () => {
    const html = await render([
      { year: 2030, days: 6, remaining: 5, overBalance: true },
    ]);
    expect(html).toContain("Warning");
    expect(html).toContain("over your balance");
  });
});
