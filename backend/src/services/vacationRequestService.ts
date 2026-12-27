import { QueryFailedError, type EntityManager } from "typeorm";
import { validateStartupEnvironment } from "../config/env.js";
import { today } from "../config/today.js";
import { initializeDataSource } from "../data-source.js";
import { RequestHistory } from "../entities/RequestHistory.js";
import { VacationRequest } from "../entities/VacationRequest.js";
import { AppError } from "../errors/AppError.js";
import {
  findBlockingRequests,
  findRequestById,
  findRequestsByUser,
  updatePendingRequest,
} from "../repositories/vacationRequestRepository.js";
import {
  assertEndNotBeforeStart,
  assertOwner,
  assertPending,
  assertRealDate,
  assertStartNotInPast,
  notPendingError,
  rangesOverlap,
} from "../rules/vacationRules.js";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type RequestInput = {
  startDate: string;
  endDate: string;
  reason: string | null;
};

function overlapError(): AppError {
  return new AppError(
    409,
    "OVERLAP",
    "You already have a request for some of these dates",
  );
}

// Two simultaneous requests can both pass the check below. The database
// constraint then refuses the second one, which must look the same to the caller.
function isOverlapViolation(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }
  const { code, constraint } = error.driverError as {
    code?: string;
    constraint?: string;
  };
  return code === "23P01" && constraint === "vacation_requests_no_overlap";
}

function assertValidDates(input: RequestInput): void {
  assertRealDate(input.startDate);
  assertRealDate(input.endDate);
  assertEndNotBeforeStart(input);
  const { APP_TIMEZONE } = validateStartupEnvironment();
  assertStartNotInPast(input.startDate, today(APP_TIMEZONE));
}

async function assertNoOverlap(
  manager: EntityManager,
  userId: string,
  input: RequestInput,
  editedId?: string,
): Promise<void> {
  const blocking = await findBlockingRequests(manager, userId);
  const overlaps = blocking.some(
    (existing) => existing.id !== editedId && rangesOverlap(existing, input),
  );
  if (overlaps) {
    throw overlapError();
  }
}

async function inTransaction<T>(
  work: (manager: EntityManager) => Promise<T>,
): Promise<T> {
  const dataSource = await initializeDataSource();
  try {
    return await dataSource.transaction(work);
  } catch (error) {
    if (isOverlapViolation(error)) {
      throw overlapError();
    }
    throw error;
  }
}

// The order matters: 404, then 403, then 409.
async function findOwnPendingRequest(
  manager: EntityManager,
  userId: string,
  id: string,
): Promise<VacationRequest> {
  // PostgreSQL fails on a malformed uuid, so it is refused before the query.
  const request = UUID_PATTERN.test(id)
    ? await findRequestById(manager, id)
    : null;
  if (!request) {
    throw new AppError(404, "NOT_FOUND", "Request not found");
  }
  assertOwner(request.userId, userId);
  assertPending(request.status);
  return request;
}

export async function createRequest(
  userId: string,
  input: RequestInput,
): Promise<VacationRequest> {
  assertValidDates(input);

  return inTransaction(async (manager) => {
    await assertNoOverlap(manager, userId, input);

    const request = await manager.save(VacationRequest, {
      userId,
      startDate: input.startDate,
      endDate: input.endDate,
      reason: input.reason,
      status: "PENDING",
      decisionComment: null,
      decidedBy: null,
      decidedAt: null,
    });
    await manager.insert(RequestHistory, {
      requestId: request.id,
      actorId: userId,
      action: "CREATED",
      details: { startDate: input.startDate, endDate: input.endDate },
    });
    return request;
  });
}

export async function updateRequest(
  userId: string,
  id: string,
  input: RequestInput,
): Promise<VacationRequest> {
  return inTransaction(async (manager) => {
    const current = await findOwnPendingRequest(manager, userId, id);
    assertValidDates(input);
    await assertNoOverlap(manager, userId, input, current.id);

    const { startDate, endDate, reason } = input;
    if (
      !(await updatePendingRequest(manager, current.id, {
        startDate,
        endDate,
        reason,
      }))
    ) {
      throw notPendingError();
    }
    // The reason is private, so history only says whether it changed.
    await manager.insert(RequestHistory, {
      requestId: current.id,
      actorId: userId,
      action: "UPDATED",
      details: {
        from: { startDate: current.startDate, endDate: current.endDate },
        to: { startDate, endDate },
        reasonChanged: current.reason !== reason,
      },
    });
    return manager.findOneByOrFail(VacationRequest, { id: current.id });
  });
}

export async function cancelRequest(
  userId: string,
  id: string,
): Promise<VacationRequest> {
  return inTransaction(async (manager) => {
    const current = await findOwnPendingRequest(manager, userId, id);
    if (
      !(await updatePendingRequest(manager, current.id, {
        status: "CANCELLED",
      }))
    ) {
      throw notPendingError();
    }
    await manager.insert(RequestHistory, {
      requestId: current.id,
      actorId: userId,
      action: "CANCELLED",
      details: { startDate: current.startDate, endDate: current.endDate },
    });
    return manager.findOneByOrFail(VacationRequest, { id: current.id });
  });
}

export async function listMyRequests(
  userId: string,
): Promise<VacationRequest[]> {
  const dataSource = await initializeDataSource();
  return findRequestsByUser(dataSource.manager, userId);
}
