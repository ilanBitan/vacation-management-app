import type { EntityManager } from "typeorm";
import type { VacationRequest } from "../entities/VacationRequest.js";
import { AppError } from "../errors/AppError.js";
import { findRequestById } from "../repositories/vacationRequestRepository.js";
import { isUuid } from "../rules/isUuid.js";

export async function findExistingRequest(
  manager: EntityManager,
  id: string,
): Promise<VacationRequest> {
  const request = isUuid(id) ? await findRequestById(manager, id) : null;
  if (!request) {
    throw new AppError(404, "NOT_FOUND", "Request not found");
  }
  return request;
}
