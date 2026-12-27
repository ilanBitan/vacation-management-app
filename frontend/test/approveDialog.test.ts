// @vitest-environment happy-dom
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, describe, expect, it } from "vitest";
import type { Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import CalendarPage from "@/pages/CalendarPage.vue";
import ReviewPage from "@/pages/ReviewPage.vue";
import { useAuthStore } from "@/stores/auth";
import { respondWith, userWithRole } from "./server";

// Two requests, so that approving "the right one" means something.
const requests = ["Dana", "Yossi"].map((name, index) => ({
  id: `request-${index + 1}`,
  employee: { id: name, name },
  startDate: "2031-03-10",
  endDate: "2031-03-12",
  days: 3,
  reason: null,
  status: "PENDING",
  decisionComment: null,
  decidedAt: null,
  createdAt: "2031-01-01T00:00:00.000Z",
}));

let wrapper: VueWrapper;

afterEach(() => {
  wrapper.unmount();
  // Dialogs are rendered outside the page.
  document.body.innerHTML = "";
});

type Checks = {
  // Null makes that check fail.
  away: number | null;
  left: number | null;
  // Every decision is refused because the dates have changed.
  changed?: boolean;
  years?: number[];
};

const CHANGED =
  "The employee changed the dates of this request. Check the new dates and decide again.";
// What the last page sent, and how often it loaded its list.
let sent: unknown[] = [];
let listLoads = 0;

// Mounts the page, and returns the approve requests it sends.
async function open(
  page: Component,
  name: string,
  { away, left, changed, years = [2031] }: Checks = { away: 2, left: 5 },
): Promise<string[]> {
  const approvals: string[] = [];
  sent = [];
  listLoads = 0;
  respondWith((url, body) => {
    if (url.endsWith("/approve") || url.endsWith("/reject")) {
      approvals.push(url);
      sent.push(JSON.parse(String(body)));
      if (changed) {
        const error = { code: "REQUEST_CHANGED", message: CHANGED };
        return { status: 409, data: { error } };
      }
    }
    if (url === "/requests" || url === "/calendar") {
      listLoads++;
    }
    if (url.endsWith("/capacity")) {
      return away === null
        ? { status: 500 }
        : { status: 200, data: { away, limit: 2, warning: away >= 2 } };
    }
    if (url.endsWith("/balance")) {
      // Only the chosen request has this balance.
      const data = {
        years: years.map((year) => ({ year, days: 3, available: 8, left })),
      };
      return left === null || url !== "/requests/request-2/balance"
        ? { status: 500 }
        : { status: 200, data };
    }
    return {
      status: 200,
      data: {
        items: requests,
        users: [],
        page: 1,
        pageSize: 10,
        total: requests.length,
      },
    };
  });

  const pinia = createPinia();
  setActivePinia(pinia);
  useAuthStore().user = userWithRole("VALIDATOR");
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/", name, component: page }],
  });
  await router.push({ name, query: { date: "2031-03-10" } });
  wrapper = mount(page, {
    attachTo: document.body,
    global: { plugins: [pinia, router] },
  });
  await flushPromises();
  return approvals;
}

async function click(selector: string, text = ""): Promise<void> {
  const found = [
    ...document.body.querySelectorAll<HTMLElement>(selector),
  ].filter((element) => element.textContent.trim().includes(text));
  expect(found, `${selector} "${text}"`).toHaveLength(1);
  found[0]!.click();
  await flushPromises();
}

const confirmation = () => document.body.querySelector('[role="alertdialog"]');

const pages = [
  {
    from: "the review page",
    page: ReviewPage,
    name: "review",
    startApproving: () => click('[aria-label^="Approve request of Yossi"]'),
    startRejecting: () => click('[aria-label^="Reject request of Yossi"]'),
  },
  {
    from: "the calendar",
    page: CalendarPage,
    name: "calendar",
    startApproving: async () => {
      // The entry appears on each of the three days.
      document.body
        .querySelector<HTMLElement>('[title="Yossi, Pending"]')!
        .click();
      await flushPromises();
      await click('[role="dialog"] button', "Approve");
    },
    startRejecting: async () => {
      document.body
        .querySelector<HTMLElement>('[title="Yossi, Pending"]')!
        .click();
      await flushPromises();
      await click('[role="dialog"] button', "Reject");
    },
  },
];

const dialogText = () =>
  confirmation()!.textContent.replace(/\s+/g, " ").trim();
const title = () => confirmation()!.querySelector("h2")!.textContent.trim();

describe.each(pages)("Approving, from $from", (from) => {
  it.each([
    ["nothing is wrong", { away: 0, left: 5 }, "Approve this request?"],
    ["no days are left", { away: 0, left: 0 }, "Approve this request?"],
    ["the team is full", { away: 2, left: 5 }, "Approve anyway?"],
    ["the balance is short", { away: 0, left: -1 }, "Approve anyway?"],
    ["both checks fail", { away: null, left: null }, "Approve this request?"],
  ])(
    "asks first when %s, and sends exactly one approve request",
    async (_name, checks, expected) => {
      const approvals = await open(from.page, from.name, checks);
      await from.startApproving();
      expect(approvals).toEqual([]);
      expect(title()).toBe(expected);

      await click('[role="alertdialog"] button', "Approve");

      expect(approvals).toEqual(["/requests/request-2/approve"]);
      expect(confirmation()).toBeNull();
    },
  );

  // Every label in the dialog with the value beside it.
  const rows = () =>
    [...confirmation()!.querySelectorAll("dt")].map((label) =>
      [label, label.nextElementSibling!].map((cell) =>
        cell.textContent.replace(/\s+/g, " ").trim(),
      ),
    );
  const headings = () =>
    [...confirmation()!.querySelectorAll("h3")].map((h) => h.textContent);

  it("shows each value with its label, in order", async () => {
    await open(from.page, from.name, { away: 1, left: 5 });
    await from.startApproving();

    expect(rows()).toEqual([
      ["Employee", "Yossi"],
      ["Dates", "10/03/2031 to 12/03/2031"],
      ["This request", "3 working days"],
      ["Available now", "8"],
      ["Left after approval", "5"],
      ["Teammates away", "1 (team limit 2)"],
    ]);
    expect(headings()).toEqual([]);
  });

  it("repeats the balance under each year, and marks a shortfall", async () => {
    await open(from.page, from.name, {
      away: 0,
      left: -1,
      years: [2031, 2032],
    });
    await from.startApproving();

    expect(headings()).toEqual(["2031", "2032"]);
    expect(rows().filter(([label]) => label!.includes("Left"))).toEqual([
      ["Warning: Left after approval", "-1"],
      ["Warning: Left after approval", "-1"],
    ]);
  });

  it("sends the dates the validator saw", async () => {
    await open(from.page, from.name);
    await from.startApproving();
    await click('[role="alertdialog"] button', "Approve");

    expect(sent).toEqual([{ startDate: "2031-03-10", endDate: "2031-03-12" }]);
  });

  it("says that the dates changed, and reloads, on approve", async () => {
    await open(from.page, from.name, { away: 0, left: 5, changed: true });
    await from.startApproving();
    const before = listLoads;

    await click('[role="alertdialog"] button', "Approve");

    expect(confirmation()).toBeNull();
    expect(document.body.textContent).toContain(CHANGED);
    expect(listLoads).toBe(before + 1);
  });

  it("says that the dates changed, and reloads, on reject", async () => {
    await open(from.page, from.name, { away: 0, left: 5, changed: true });
    await from.startRejecting();
    const before = listLoads;

    const comment = document.body.querySelector("textarea")!;
    comment.value = "No cover";
    comment.dispatchEvent(new Event("input"));
    await flushPromises();
    comment
      .closest("form")!
      .dispatchEvent(new Event("submit", { cancelable: true }));
    await flushPromises();

    expect(sent).toEqual([
      {
        startDate: "2031-03-10",
        endDate: "2031-03-12",
        comment: "No cover",
      },
    ]);
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    expect(document.body.textContent).toContain(CHANGED);
    expect(listLoads).toBe(before + 1);
  });

  it("says which check could not be loaded", async () => {
    await open(from.page, from.name, { away: null, left: 5 });
    await from.startApproving();
    expect(dialogText()).toContain("Could not check how many teammates");
    expect(dialogText()).not.toContain("Could not load the balance");
  });

  it("says when the balance could not be loaded", async () => {
    await open(from.page, from.name, { away: 0, left: null });
    await from.startApproving();
    expect(dialogText()).toContain("Could not load the balance.");
  });

  it("sends nothing on Close", async () => {
    const approvals = await open(from.page, from.name);
    await from.startApproving();
    expect(confirmation()).not.toBeNull();

    await click('[role="alertdialog"] button', "Close");

    expect(approvals).toEqual([]);
    expect(confirmation()).toBeNull();
  });
});
