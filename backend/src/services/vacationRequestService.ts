import { QueryFailedError, type EntityManager } from "typeorm";
import { validateStartupEnvironment } from "../config/env.js";
import { today } from "../config/today.js";
import { initializeDataSource } from "../data-source.js";
import type { DomainEvent } from "../events/domainEvents.js";
import { domainEvents } from "../events/index.js";
import { RequestHistory } from "../entities/RequestHistory.js";
import { VacationRequest } from "../entities/VacationRequest.js";
import { AppError } from "../errors/AppError.js";
import {
  findBlockingRequests,
  findRequestPage,
  findRequestsByUser,
  updatePendingRequest,
  type RequestFilter,
} from "../repositories/vacationRequestRepository.js";
import {
  assertEndNotBeforeStart,
  assertOwner,
  assertPending,
  assertRealDate,
  assertRejectionComment,
  assertStartNotInPast,
  assertWithinDateLimits,
  notPendingError,
  rangesOverlap,
  requestChangedError,
  type DateRange,
} from "../rules/vacationRules.js";
import { findExistingRequest } from "./requestLookup.js";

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
  const currentDay = today(APP_TIMEZONE);
  assertStartNotInPast(input.startDate, currentDay);
  assertWithinDateLimits(input, currentDay);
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
  const request = await findExistingRequest(manager, id);
  assertOwner(request.userId, userId);
  assertPending(request.status);
  return request;
}

// Called only after the transaction has committed.
function announce(
  type: DomainEvent["type"],
  request: VacationRequest,
): Promise<void> {
  return domainEvents.publish({
    type,
    requestId: request.id,
    ownerId: request.userId,
    startDate: request.startDate,
    endDate: request.endDate,
  });
}

export async function createRequest(
  userId: string,
  input: RequestInput,
): Promise<VacationRequest> {
  assertValidDates(input);

  const created = await inTransaction(async (manager) => {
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
  await announce("RequestCreated", created);
  return created;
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

export async function listAllRequests(filter: RequestFilter) {
  const dataSource = await initializeDataSource();
  return findRequestPage(dataSource.manager, filter);
}

// The dates are the ones the validator was looking at when they decided.
export async function decideRequest(
  validatorId: string,
  id: string,
  status: "APPROVED" | "REJECTED",
  { comment, ...seen }: DateRange & { comment: string | null },
): Promise<VacationRequest> {
  if (status === "REJECTED") {
    assertRejectionComment(comment);
  }
  assertRealDate(seen.startDate);
  assertRealDate(seen.endDate);
  assertEndNotBeforeStart(seen);

  const decided = await inTransaction(async (manager) => {
    const current = await findExistingRequest(manager, id);
    assertPending(current.status);
    // Someone may have decided or edited since, so the update itself checks.
    const updated = await updatePendingRequest(
      manager,
      current.id,
      {
        status,
        decisionComment: comment,
        decidedBy: validatorId,
        decidedAt: new Date(),
      },
      seen,
    );
    if (!updated) {
      // Read again to say why: decided or cancelled, or else the dates differ.
      const latest = await findExistingRequest(manager, id);
      assertPending(latest.status);
      throw requestChangedError();
    }
    await manager.insert(RequestHistory, {
      requestId: current.id,
      actorId: validatorId,
      action: status,
      details: { startDate: seen.startDate, endDate: seen.endDate },
    });
    return manager.findOneByOrFail(VacationRequest, { id: current.id });
  });
  await announce(
    status === "APPROVED" ? "RequestApproved" : "RequestRejected",
    decided,
  );
  return decided;
}
