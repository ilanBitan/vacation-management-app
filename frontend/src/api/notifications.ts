import { api } from "./client";
import type { Notification } from "./types";

export async function fetchNotifications(): Promise<{
  items: Notification[];
  unreadCount: number;
}> {
  const { data } = await api.get<{
    items: Notification[];
    unreadCount: number;
  }>("/notifications");
  return data;
}

export async function markNotificationRead(id: string): Promise<void> {
  await api.post(`/notifications/${id}/read`);
}

export async function markAllNotificationsRead(): Promise<void> {
  await api.post("/notifications/read-all");
}
