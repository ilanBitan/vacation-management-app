import { describe, expect, it } from "vitest";
import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import type { CalendarItem, HistoryEntry, Role } from "@/api/types";
import CalendarDetails from "@/components/CalendarDetails.vue";
import HistoryTimeline from "@/components/HistoryTimeline.vue";

const march = { startDate: "2031-03-10", endDate: "2031-03-12" };

describe("HistoryTimeline", () => {
  it("shows the actor, the action and the date change", async () => {
    const entries: HistoryEntry[] = [
      {
        id: "1",
        action: "UPDATED",
        actor: { id: "a", name: "Dana" },
        createdAt: "2031-01-02T10:00:00.000Z",
        details: {
          from: march,
          to: { startDate: "2031-03-11", endDate: "2031-03-11" },
          reasonChanged: false,
        },
      },
    ];
    const html = await renderToString(
      createSSRApp(HistoryTimeline, { entries }),
    );

    expect(html).toContain("Edited by Dana");
    expect(html).toContain("2031-03-10 to 2031-03-12 changed to 2031-03-11");
    expect(html).not.toContain("Reason changed");
  });
});

describe("History button in the calendar details", () => {
  const item: CalendarItem = {
    id: "1",
    employee: { id: "a", name: "Dana" },
    ...march,
    days: 3,
    status: "APPROVED",
  };
  const render = (role: Role, mine: boolean) =>
    renderToString(
      createSSRApp(CalendarDetails, { item, role, mine, busy: false }),
    );

  it.each([
    ["the owner", "REQUESTER", true, true],
    ["a validator", "VALIDATOR", false, true],
    ["another requester", "REQUESTER", false, false],
  ] as const)("for %s", async (_who, role, mine, shown) => {
    expect((await render(role, mine)).includes("History")).toBe(shown);
  });
});
