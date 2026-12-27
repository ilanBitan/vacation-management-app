import { defineStore } from "pinia";
import { ref } from "vue";
import { errorMessage } from "@/api/errors";
import * as notificationsApi from "@/api/notifications";
import type { Notification } from "@/api/types";

export const useNotificationsStore = defineStore("notifications", () => {
  const items = ref<Notification[]>([]);
  const unreadCount = ref(0);
  const error = ref("");
  let latest = 0;

  // A failed refresh keeps what was already there.
  async function load(): Promise<void> {
    const current = ++latest;
    try {
      const inbox = await notificationsApi.fetchNotifications();
      // An older answer, or one for a user who has logged out, is dropped.
      if (current === latest) {
        items.value = inbox.items;
        unreadCount.value = inbox.unreadCount;
        error.value = "";
      }
    } catch (cause) {
      if (current === latest) {
        error.value = errorMessage(cause);
      }
    }
  }

  async function change(send: () => Promise<void>): Promise<void> {
    try {
      await send();
      await load();
    } catch (cause) {
      error.value = errorMessage(cause);
    }
  }

  const markRead = (id: string) =>
    change(() => notificationsApi.markNotificationRead(id));
  const markAllRead = () => change(notificationsApi.markAllNotificationsRead);

  function reset(): void {
    latest++;
    items.value = [];
    unreadCount.value = 0;
    error.value = "";
  }

  return { items, unreadCount, error, load, markRead, markAllRead, reset };
});
