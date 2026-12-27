import { In, type EntityManager } from "typeorm";
import type { DateRange } from "../rules/vacationRules.js";
import { User } from "../entities/User.js";
import {
  VacationRequest,
  type VacationStatus,
} from "../entities/VacationRequest.js";

export type RequestFilter = {
  status?: VacationStatus;
  userId?: string;
  page: number;
  pageSize: number;
};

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
// for example because a validator decided it at the same moment. With "seen",
// also when its dates are no longer those.
export async function updatePendingRequest(
  manager: EntityManager,
  id: string,
  changes: Partial<
    Pick<
      VacationRequest,
      | "startDate"
      | "endDate"
      | "reason"
      | "status"
      | "decisionComment"
      | "decidedBy"
      | "decidedAt"
    >
  >,
  seen?: DateRange,
): Promise<boolean> {
  const result = await manager.update(
    VacationRequest,
    {
      id,
      status: "PENDING",
      ...(seen && { startDate: seen.startDate, endDate: seen.endDate }),
    },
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

// The join brings the employee name in the same query as the requests.
export async function findRequestPage(
  manager: EntityManager,
  { status, userId, page, pageSize }: RequestFilter,
) {
  const query = manager.createQueryBuilder(VacationRequest, "request");
  if (status) {
    query.andWhere("request.status = :status", { status });
  }
  if (userId) {
    query.andWhere("request.userId = :userId", { userId });
  }
  const total = await query.getCount();

  const { entities, raw } = await query
    .innerJoin(User, "employee", "employee.id = request.userId")
    .addSelect("employee.name", "employee_name")
    .orderBy("request.createdAt", "DESC")
    // Without a tie-breaker, equal timestamps could repeat or skip between pages.
    .addOrderBy("request.id", "DESC")
    .offset((page - 1) * pageSize)
    .limit(pageSize)
    .getRawAndEntities<{ employee_name: string }>();

  const rows = entities.map((request, index) => ({
    request,
    employeeName: raw[index]!.employee_name,
  }));
  return { rows, total };
}

// Every request that holds at least one day of the range, with the employee name
// in the same query. Only the id and name of the user are read.
export function findRequestsInRange(
  manager: EntityManager,
  { startDate, endDate }: DateRange,
): Promise<VacationRequest[]> {
  return manager
    .createQueryBuilder(VacationRequest, "request")
    .innerJoin("request.user", "employee")
    .addSelect(["employee.id", "employee.name"])
    .where("request.status IN (:...statuses)", {
      statuses: ["PENDING", "APPROVED"],
    })
    .andWhere("request.startDate <= :endDate", { endDate })
    .andWhere("request.endDate >= :startDate", { startDate })
    .orderBy("request.startDate", "ASC")
    .addOrderBy("employee.name", "ASC")
    .addOrderBy("request.id", "ASC")
    .getMany();
}
