import { describe, expect, it } from "vitest";
import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import type { YearCost } from "@/api/types";
import BalanceSummary from "@/components/BalanceSummary.vue";
import CostNotice from "@/components/CostNotice.vue";

const render = (years: YearCost[], editing = false) =>
  renderToString(createSSRApp(CostNotice, { years, editing }));
const text = (html: string) =>
  html.replace(/<!--.*?-->|<[^>]*>/g, "").replace(/\s+/g, " ");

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

describe("what the chosen dates do to the balance", () => {
  const cost = [{ year: 2030, days: 1, remaining: 18, overBalance: false }];

  it("says what is available now and what will be left", async () => {
    const shown = text(await render(cost));
    expect(shown).toContain("this request takes 1 working day.");
    expect(shown).toContain("Available now: 18.");
    expect(shown).toContain("Left after this request: 17.");
  });

  it("says that an edit counts the days it already holds", async () => {
    expect(text(await render(cost, true))).toContain(
      "Available now, including the days it already holds: 18.",
    );
  });

  it("explains the balance table", async () => {
    const html = await renderToString(
      createSSRApp(BalanceSummary, { balances: [] }),
    );
    expect(html).toContain(
      "Weekends are not counted. Used includes approved future vacations.",
    );
  });
});
