import { initializeDataSource } from "../data-source.js";
import { Notification } from "../entities/Notification.js";
import { AppError } from "../errors/AppError.js";
import {
  countUnread,
  findNotifications,
  markRead,
} from "../repositories/notificationRepository.js";
import { isUuid } from "../rules/isUuid.js";
import { assertOwnNotification } from "../rules/notificationRules.js";

// Older ones stay in the database but are not listed.
const LIST_LIMIT = 50;

export async function listNotifications(userId: string) {
  const { manager } = await initializeDataSource();
  const rows = await findNotifications(manager, userId, LIST_LIMIT);
  return {
    items: rows.map(({ id, requestId, message, readAt, createdAt }) => ({
      id,
      requestId,
      message,
      readAt,
      createdAt,
    })),
    unreadCount: await countUnread(manager, userId),
  };
}

export async function readNotification(userId: string, id: string) {
  const { manager } = await initializeDataSource();
  const notification = isUuid(id)
    ? await manager.findOneBy(Notification, { id })
    : null;
  if (!notification) {
    throw new AppError(404, "NOT_FOUND", "Notification not found");
  }
  assertOwnNotification(notification.userId, userId);
  await markRead(manager, { userId, id });
}

export async function readAllNotifications(userId: string) {
  const { manager } = await initializeDataSource();
  await markRead(manager, { userId });
}
