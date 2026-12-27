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

export function findRequestById(
  manager: EntityManager,
  id: string,
): Promise<VacationRequest | null> {
  return manager.findOneBy(VacationRequest, { id });
}

// Returns false when the request stopped being PENDING after it was read,
// for example because a validator decided it at the same moment.
export async function updatePendingRequest(
  manager: EntityManager,
  id: string,
  changes: Partial<
    Pick<VacationRequest, "startDate" | "endDate" | "reason" | "status">
  >,
): Promise<boolean> {
  const result = await manager.update(
    VacationRequest,
    { id, status: "PENDING" },
    changes,
  );
  return result.affected === 1;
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
