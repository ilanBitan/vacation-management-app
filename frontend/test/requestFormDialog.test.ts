// @vitest-environment happy-dom
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import RequestFormDialog from "@/components/RequestFormDialog.vue";
import { respondWith } from "./server";

const request = {
  id: "1",
  startDate: "2031-03-10",
  endDate: "2031-03-12",
  reason: null,
  status: "PENDING" as const,
  decisionComment: null,
  decidedAt: null,
  createdAt: "2031-01-01T00:00:00.000Z",
};

let wrapper: VueWrapper;

afterEach(() => {
  wrapper.unmount();
  document.body.innerHTML = "";
});

describe("a refusal from the server", () => {
  it.each([
    ["#start-date", "2031-03-11"],
    ["#end-date", "2031-03-13"],
    ["#reason", "trip"],
  ])("is cleared when %s changes", async (field, value) => {
    respondWith((url) =>
      url === "/requests/1"
        ? { status: 409, data: { error: { message: "Dates overlap" } } }
        : {
            status: 200,
            data: { years: [], away: 0, warning: false, suggestions: [] },
          },
    );
    wrapper = mount(RequestFormDialog, {
      attachTo: document.body,
      props: { request },
    });
    await flushPromises();
    document.body
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { cancelable: true }));
    await flushPromises();
    expect(document.body.textContent).toContain("Dates overlap");

    const input = document.body.querySelector<HTMLInputElement>(field)!;
    input.value = value;
    input.dispatchEvent(new Event("input"));
    await flushPromises();

    expect(document.body.textContent).not.toContain("Dates overlap");
  });
});

describe("a refusal for the chosen dates", () => {
  it("is shown once, before saving", async () => {
    const message = "A vacation can be at most 366 days long";
    respondWith(() => ({ status: 400, data: { error: { message } } }));
    wrapper = mount(RequestFormDialog, {
      attachTo: document.body,
      props: { request },
    });
    await flushPromises();

    expect(document.body.textContent?.split(message)).toHaveLength(2);
  });
});
