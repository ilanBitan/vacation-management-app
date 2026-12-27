import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it } from "vitest";
import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import type { Notification } from "@/api/types";
import NotificationList from "@/components/NotificationList.vue";
import { useNotificationsStore } from "@/stores/notifications";
import { respondWith } from "./server";

const unread: Notification = {
  id: "1",
  requestId: "2",
  message: "Your request was approved",
  readAt: null,
  createdAt: "2031-01-02T10:00:00.000Z",
};

beforeEach(() => {
  setActivePinia(createPinia());
});

const inbox = { status: 200, data: { items: [unread], unreadCount: 1 } };

describe("notifications store", () => {
  it("keeps the old list when a refresh fails", async () => {
    const store = useNotificationsStore();
    respondWith(() => inbox);
    await store.load();
    respondWith(() => ({ status: 500 }));
    await store.load();

    expect(store.unreadCount).toBe(1);
    expect(store.error).not.toBe("");
  });

  it("reloads after marking as read", async () => {
    const calls: string[] = [];
    respondWith((url) => {
      calls.push(url);
      return inbox;
    });
    await useNotificationsStore().markRead("1");

    expect(calls).toEqual(["/notifications/1/read", "/notifications"]);
  });

  it("drops an answer that arrives after logout", async () => {
    const store = useNotificationsStore();
    respondWith(() => inbox);
    const loading = store.load();
    store.reset();
    await loading;

    expect(store.items).toEqual([]);
    expect(store.unreadCount).toBe(0);
  });
});

describe("NotificationList", () => {
  const render = (items: Notification[]) =>
    renderToString(createSSRApp(NotificationList, { items }));

  it("marks unread ones in words and offers to read them", async () => {
    const html = await render([unread]);
    expect(html).toContain("New:");
    expect(html).toContain("Mark as read");
  });

  it("offers nothing for a read one", async () => {
    const html = await render([{ ...unread, readAt: unread.createdAt }]);
    expect(html).not.toContain("Mark as read");
  });
});
