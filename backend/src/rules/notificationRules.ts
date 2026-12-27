import { AppError } from "../errors/AppError.js";

export function assertOwnNotification(ownerId: string, userId: string): void {
  if (ownerId !== userId) {
    throw new AppError(403, "NOT_OWNER", "This is not your notification");
  }
}
