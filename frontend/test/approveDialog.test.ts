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

// Mounts the page with a full team, and returns the approve requests it sends.
async function open(page: Component, name: string): Promise<string[]> {
  const approvals: string[] = [];
  respondWith((url) => {
    if (url.endsWith("/approve")) {
      approvals.push(url);
    }
    if (url.endsWith("/capacity")) {
      return { status: 200, data: { away: 2, limit: 2, warning: true } };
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
  },
];

describe.each(pages)("Approve anyway, from $from", (from) => {
  it("sends exactly one approve request, for the chosen request", async () => {
    const approvals = await open(from.page, from.name);
    await from.startApproving();
    expect(approvals).toEqual([]);

    await click('[role="alertdialog"] button', "Approve");

    expect(approvals).toEqual(["/requests/request-2/approve"]);
    expect(confirmation()).toBeNull();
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
