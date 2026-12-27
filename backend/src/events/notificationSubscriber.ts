import { initializeDataSource } from "../data-source.js";
import { insertNotifications } from "../repositories/notificationRepository.js";
import {
  findUserById,
  findValidators,
} from "../repositories/userRepository.js";
import { formatDate } from "../rules/dates.js";
import type { DomainEvent } from "./domainEvents.js";

async function notificationsFor(event: DomainEvent) {
  const { startDate, endDate } = event;
  const dates =
    startDate === endDate
      ? formatDate(startDate)
      : `${formatDate(startDate)} to ${formatDate(endDate)}`;

  if (event.type === "RequestCreated") {
    const owner = await findUserById(event.ownerId);
    const message = `${owner?.name ?? "Someone"} requested vacation: ${dates}`;
    return (await findValidators()).map(({ id }) => ({ userId: id, message }));
  }

  const decision = event.type === "RequestApproved" ? "approved" : "rejected";
  const message = `Your vacation request for ${dates} was ${decision}`;
  return [{ userId: event.ownerId, message }];
}

export async function createNotifications(event: DomainEvent): Promise<void> {
  const notifications = await notificationsFor(event);
  const { manager } = await initializeDataSource();
  await insertNotifications(
    manager,
    notifications.map((notification) => ({
      ...notification,
      requestId: event.requestId,
    })),
  );
}
