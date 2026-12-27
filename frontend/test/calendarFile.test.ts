// @vitest-environment happy-dom
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { createMemoryHistory } from "vue-router";
import { api } from "@/api/client";
import CalendarFileButton from "@/components/CalendarFileButton.vue";
import { createAppRouter } from "@/router";
import { redirectWhenSessionExpires } from "@/router/sessionExpiry";
import { useAuthStore } from "@/stores/auth";
import { respondWith, userWithRole } from "./server";

const router = createAppRouter(createMemoryHistory());
const file = "BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n";

let saved: { name: string; content: Blob }[];

beforeAll(() => redirectWhenSessionExpires(api, router));

beforeEach(() => {
  setActivePinia(createPinia());
  saved = [];
  let blob: Blob;
  vi.spyOn(URL, "createObjectURL").mockImplementation((content) => {
    blob = content as Blob;
    return "blob:test";
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    saved.push({ name: this.download, content: blob });
  });
});

afterEach(() => vi.restoreAllMocks());

async function download(status: number) {
  respondWith((url) => {
    if (url === "/auth/me") {
      return { status: 200, data: { user: userWithRole("REQUESTER") } };
    }
    return status === 200
      ? {
          status,
          data: file,
          headers: {
            "content-disposition": 'attachment; filename="vacation-x.ics"',
          },
        }
      : { status, data: { error: { message: "Not approved" } } };
  });
  await router.push("/calendar");
  // Restored as after a page load, so going to login does not ask again.
  await useAuthStore().restore();
  const wrapper = mount(CalendarFileButton, {
    props: { requestId: "1", label: "Dana" },
  });
  await wrapper.get("button").trigger("click");
  await flushPromises();
  return wrapper;
}

describe("downloading a calendar file", () => {
  it("saves the file under the name the server gave", async () => {
    await download(200);

    expect(saved.map((entry) => entry.name)).toEqual(["vacation-x.ics"]);
    expect(await saved[0]!.content.text()).toBe(file);
  });

  it("goes to login on an expired session and saves nothing", async () => {
    await download(401);

    expect(saved).toEqual([]);
    expect(useAuthStore().user).toBeNull();
    expect(router.currentRoute.value.name).toBe("login");
  });

  it("shows another error and saves nothing", async () => {
    const wrapper = await download(409);

    expect(saved).toEqual([]);
    expect(wrapper.text()).toContain("Not approved");
  });
});
