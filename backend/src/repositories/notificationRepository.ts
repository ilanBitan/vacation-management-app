import { IsNull, type EntityManager } from "typeorm";
import { Notification } from "../entities/Notification.js";

export async function insertNotifications(
  manager: EntityManager,
  rows: Pick<Notification, "userId" | "requestId" | "message">[],
): Promise<void> {
  if (rows.length > 0) {
    await manager.insert(Notification, rows);
  }
}

export function findNotifications(
  manager: EntityManager,
  userId: string,
  limit: number,
): Promise<Notification[]> {
  return manager.find(Notification, {
    where: { userId },
    order: { createdAt: "DESC", id: "DESC" },
    take: limit,
  });
}

export function countUnread(
  manager: EntityManager,
  userId: string,
): Promise<number> {
  return manager.countBy(Notification, { userId, readAt: IsNull() });
}

// Only unread ones, so a second click keeps the first time.
export async function markRead(
  manager: EntityManager,
  where: { userId: string; id?: string },
): Promise<void> {
  await manager.update(
    Notification,
    { ...where, readAt: IsNull() },
    { readAt: new Date() },
  );
}
