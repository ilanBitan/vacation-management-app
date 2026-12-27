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
    expect(html).toContain("10/03/2031 to 12/03/2031 changed to 11/03/2031");
    expect(html).not.toContain("Reason changed");
  });
});

describe("buttons in the calendar details", () => {
  const item: CalendarItem = {
    id: "1",
    employee: { id: "a", name: "Dana" },
    ...march,
    days: 3,
    status: "APPROVED",
  };
  const render = (role: Role, mine: boolean, status = item.status) =>
    renderToString(
      createSSRApp(CalendarDetails, {
        item: { ...item, status },
        role,
        mine,
        busy: false,
      }),
    );

  it.each([
    ["the owner", "REQUESTER", true, true],
    ["a validator", "VALIDATOR", false, true],
    ["another requester", "REQUESTER", false, false],
  ] as const)("for %s", async (_who, role, mine, shown) => {
    const html = await render(role, mine);

    expect(html.includes("History")).toBe(shown);
    expect(html.includes("Add to calendar")).toBe(shown);
  });

  it("offers no calendar file for a pending request", async () => {
    expect(await render("VALIDATOR", false, "PENDING")).not.toContain(
      "Add to calendar",
    );
  });
});
