import { initializeDataSource } from "../data-source.js";
import type { User } from "../entities/User.js";
import { findUserById } from "../repositories/userRepository.js";
import { assertApproved, buildCalendarFile } from "../rules/icsRules.js";
import { assertOwnerOrValidator } from "../rules/vacationRules.js";
import { findExistingRequest } from "./requestLookup.js";

export async function exportRequest(viewer: User, requestId: string) {
  const { manager } = await initializeDataSource();
  const request = await findExistingRequest(manager, requestId);
  assertOwnerOrValidator(viewer, request.userId);
  assertApproved(request.status);

  const owner = await findUserById(request.userId);
  return {
    fileName: `vacation-${request.startDate}.ics`,
    content: buildCalendarFile({
      requestId: request.id,
      employeeName: owner!.name,
      startDate: request.startDate,
      endDate: request.endDate,
      approvedAt: request.decidedAt!,
    }),
  };
}
