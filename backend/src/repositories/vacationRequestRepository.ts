import { In, type EntityManager } from "typeorm";
import { VacationRequest } from "../entities/VacationRequest.js";

// The requests that stop the user from booking the same days again.
export function findBlockingRequests(
  manager: EntityManager,
  userId: string,
): Promise<VacationRequest[]> {
  return manager.findBy(VacationRequest, {
    userId,
    status: In(["PENDING", "APPROVED"]),
  });
}

export function findRequestsByUser(
  manager: EntityManager,
  userId: string,
): Promise<VacationRequest[]> {
  return manager.find(VacationRequest, {
    where: { userId },
    order: { startDate: "DESC", createdAt: "DESC" },
  });
}
