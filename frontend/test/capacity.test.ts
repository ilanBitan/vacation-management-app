import { describe, expect, it } from "vitest";
import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import type { Capacity } from "@/api/types";
import CapacityNotice from "@/components/CapacityNotice.vue";
import { useApproval } from "@/composables/useApproval";
import { respondWith } from "./server";

const render = (capacity: Capacity) =>
  renderToString(createSSRApp(CapacityNotice, { capacity }));

describe("CapacityNotice", () => {
  it("only informs below the limit", async () => {
    const html = await render({
      away: 0,
      limit: 2,
      warning: false,
      suggestions: [],
    });
    expect(html).toContain("No teammates are away");
    expect(html).not.toContain("Warning");
  });

  it("warns at the limit and offers the quieter dates", async () => {
    const html = await render({
      away: 2,
      limit: 2,
      warning: true,
      suggestions: [
        { startDate: "2031-03-07", endDate: "2031-03-09", away: 0 },
      ],
    });
    expect(html).toContain("Warning: 2 teammates are away");
    expect(html).toContain("You can still save");
    expect(html).toContain("07/03/2031 to 09/03/2031");
  });
});

describe("useApproval", () => {
  const target = {
    id: "1",
    employee: { id: "2", name: "Dana" },
    startDate: "2031-03-07",
    endDate: "2031-03-09",
  };

  async function approveWith(capacity: { status: number; warning?: boolean }) {
    const calls: string[] = [];
    respondWith((url) => {
      calls.push(url);
      return url.endsWith("/capacity")
        ? {
            status: capacity.status,
            data: { away: 2, limit: 2, warning: capacity.warning },
          }
        : { status: 200 };
    });
    const approval = useApproval(() => Promise.resolve());
    await approval.requestApproval(target);
    return { calls, approval };
  }

  it("approves straight away below the limit", async () => {
    const { calls, approval } = await approveWith({
      status: 200,
      warning: false,
    });
    expect(calls).toContain("/requests/1/approve");
    expect(approval.confirming.value).toBeNull();
  });

  it.each([
    ["at the limit", { status: 200, warning: true }],
    ["when the check fails", { status: 500 }],
  ])("asks first %s, and then approves", async (_name, capacity) => {
    const { calls, approval } = await approveWith(capacity);
    expect(calls).not.toContain("/requests/1/approve");
    expect(approval.confirming.value?.target).toEqual(target);

    await approval.approve(target);
    expect(calls).toContain("/requests/1/approve");
  });
});
