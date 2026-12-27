import { describe, expect, it } from "vitest";
import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import StatusBadge from "@/components/StatusBadge.vue";

describe("StatusBadge", () => {
  it.each([
    ["PENDING", "Pending", "bg-orange-100"],
    ["APPROVED", "Approved", "bg-green-100"],
    ["REJECTED", "Rejected", "bg-red-100"],
    ["CANCELLED", "Cancelled", "bg-gray-100"],
  ])("shows %s as text and color", async (status, label, color) => {
    const html = await renderToString(createSSRApp(StatusBadge, { status }));

    expect(html).toContain(`>${label}<`);
    expect(html).toContain(color);
  });
});
