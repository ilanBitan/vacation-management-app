import { initializeDataSource } from "../data-source.js";
import type { User } from "../entities/User.js";
import { findHistory } from "../repositories/historyRepository.js";
import { assertOwnerOrValidator } from "../rules/vacationRules.js";
import { findExistingRequest } from "./requestLookup.js";

export async function getHistory(viewer: User, requestId: string) {
  const { manager } = await initializeDataSource();
  const request = await findExistingRequest(manager, requestId);
  assertOwnerOrValidator(viewer, request.userId);

  const entries = await findHistory(manager, request.id);
  return entries.map((entry) => ({
    id: entry.id,
    action: entry.action,
    actor: { id: entry.actorId, name: entry.actor.name },
    createdAt: entry.createdAt,
    details: entry.details,
  }));
}
