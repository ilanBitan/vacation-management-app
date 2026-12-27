import { describe, expect, it } from "vitest";
import { createSSRApp, type Component } from "vue";
import { renderToString } from "vue/server-renderer";
import { api } from "@/api/client";
import type { CalendarItem, Role } from "@/api/types";
import CalendarDetails from "@/components/CalendarDetails.vue";
import CalendarGrid from "@/components/CalendarGrid.vue";
import { useCalendarItems } from "@/composables/useCalendarItems";
import { monthWeeks } from "@/lib/calendar";

function item(
  name: string,
  startDate: string,
  endDate: string,
  status: CalendarItem["status"] = "APPROVED",
): CalendarItem {
  return {
    id: name,
    employee: { id: name, name },
    startDate,
    endDate,
    days: 1,
    status,
  };
}

const render = (component: Component, props: Record<string, unknown>) =>
  renderToString(createSSRApp(component, props));

async function renderMonth(day: string, items: CalendarItem[]) {
  const html = await render(CalendarGrid, {
    weeks: monthWeeks(day),
    items,
    today: "2027-01-05",
    month: day.slice(0, 7),
    maxPerDay: 3,
  });
  // One piece of HTML for each day cell, by its date.
  return new Map(
    html
      .split("<td")
      .slice(1)
      .map((cell) => [/data-day="([^"]+)"/.exec(cell)![1]!, cell]),
  );
}

const daysWith = (cells: Map<string, string>, text: string) =>
  [...cells].filter(([, html]) => html.includes(text)).map(([day]) => day);

describe("CalendarGrid", () => {
  const crossing = [item("Dana", "2027-01-30", "2027-02-02")];

  // The February grid starts on Sunday 31 January, so 30 January is not in it.
  it.each([
    ["2027-01-01", ["2027-01-30", "2027-01-31", "2027-02-01", "2027-02-02"]],
    ["2027-02-01", ["2027-01-31", "2027-02-01", "2027-02-02"]],
  ])(
    "names a vacation crossing two months on each day of %s",
    async (month, days) => {
      expect(daysWith(await renderMonth(month, crossing), "Dana")).toEqual(
        days,
      );
    },
  );

  it("writes dates as DD/MM/YYYY, also in accessible labels", async () => {
    const cells = await renderMonth(
      "2027-01-01",
      ["Ann", "Ben", "Cat", "Dan"].map((name) =>
        item(name, "2027-01-10", "2027-01-10"),
      ),
    );
    expect(cells.get("2027-01-10")).toContain("Sun 10/01/2027");
    expect(cells.get("2027-01-10")).toContain(
      'aria-label="1 more on Sun 10/01/2027, show all"',
    );
  });

  it("marks only today", async () => {
    const cells = await renderMonth("2027-01-01", []);
    expect(daysWith(cells, 'aria-current="date"')).toEqual(["2027-01-05"]);
  });

  it("shows status with a label as well as a color", async () => {
    const cells = await renderMonth("2027-01-01", [
      item("Dana", "2027-01-10", "2027-01-10"),
      item("Yossi", "2027-01-11", "2027-01-11", "PENDING"),
    ]);
    expect(cells.get("2027-01-10")).toContain("bg-green-100");
    expect(cells.get("2027-01-10")).toContain("Dana, Approved");
    expect(cells.get("2027-01-11")).toContain("bg-orange-100");
    expect(cells.get("2027-01-11")).toContain("Yossi, Pending");
  });

  const people = ["Ann", "Ben", "Cat", "Dan", "Eve"].map((name) =>
    item(name, "2027-01-10", "2027-01-10"),
  );

  it("shows three names and counts the rest", async () => {
    const cell = (await renderMonth("2027-01-01", people)).get("2027-01-10")!;
    expect(cell).toContain("+2 more");
    expect(cell).toContain("Cat");
    expect(cell).not.toContain("Dan,");
  });

  it("has no counter when everyone fits", async () => {
    const cells = await renderMonth("2027-01-01", people.slice(0, 3));
    expect(daysWith(cells, "more")).toEqual([]);
  });
});

describe("CalendarDetails buttons", () => {
  it.each<[Role, CalendarItem["status"], boolean]>([
    ["VALIDATOR", "PENDING", true],
    ["VALIDATOR", "APPROVED", false],
    ["REQUESTER", "PENDING", false],
    ["REQUESTER", "APPROVED", false],
  ])("for a %s and a %s vacation: %s", async (role, status, visible) => {
    const html = await render(CalendarDetails, {
      item: item("Dana", "2027-01-10", "2027-01-10", status),
      role,
      mine: false,
      busy: false,
    });
    expect(/Approve\s*</.test(html)).toBe(visible);
    expect(/Reject\s*</.test(html)).toBe(visible);
  });

  it.each([
    [{ reason: "Family trip" }, true],
    [{ reason: null }, false],
    [{}, false],
  ])("shows the reason only when sent: %j", async (extra, visible) => {
    const html = await render(CalendarDetails, {
      item: { ...item("Dana", "2027-01-10", "2027-01-10"), ...extra },
      role: "REQUESTER",
      mine: false,
      busy: false,
    });
    expect(html.includes(">Reason<")).toBe(visible);
  });
});

describe("loading the calendar", () => {
  // Holds every request until the test answers it, in any order.
  function holdRequests() {
    const waiting: ((items: CalendarItem[] | Error) => void)[] = [];
    api.defaults.adapter = (config) =>
      new Promise((resolve, reject) => {
        waiting.push((answer) => {
          if (answer instanceof Error) {
            reject(answer);
            return;
          }
          resolve({
            data: { items: answer },
            status: 200,
            statusText: "",
            headers: {},
            config,
          });
        });
      });
    return waiting;
  }

  const sent = () => new Promise((done) => setTimeout(done));

  it.each([
    ["answer", [item("Old", "2027-01-10", "2027-01-10")]],
    ["failure", new Error("late")],
  ])("ignores a late %s for a month already left", async (_kind, late) => {
    const waiting = holdRequests();
    const calendar = useCalendarItems();
    const first = calendar.load("2026-12-27", "2027-02-06");
    const second = calendar.load("2027-01-31", "2027-03-06");
    await sent();

    waiting[1]!([item("New", "2027-02-10", "2027-02-10")]);
    await second;
    waiting[0]!(late);
    await first;

    expect(calendar.items.value.map((entry) => entry.id)).toEqual(["New"]);
    expect(calendar.error.value).toBe("");
    expect(calendar.loading.value).toBe(false);
  });

  it("keeps loading while the newest request is open", async () => {
    const waiting = holdRequests();
    const calendar = useCalendarItems();
    const first = calendar.load("2026-12-27", "2027-02-06");
    void calendar.load("2027-01-31", "2027-03-06");
    await sent();

    waiting[0]!([]);
    await first;

    expect(calendar.loading.value).toBe(true);
  });
});
