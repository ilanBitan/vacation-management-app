import { QueryFailedError } from "typeorm";
import { validateStartupEnvironment } from "../config/env.js";
import { today } from "../config/today.js";
import { initializeDataSource } from "../data-source.js";
import { RequestHistory } from "../entities/RequestHistory.js";
import { VacationRequest } from "../entities/VacationRequest.js";
import { AppError } from "../errors/AppError.js";
import {
  findBlockingRequests,
  findRequestsByUser,
} from "../repositories/vacationRequestRepository.js";
import {
  assertEndNotBeforeStart,
  assertRealDate,
  assertStartNotInPast,
  rangesOverlap,
} from "../rules/vacationRules.js";

export type NewRequest = {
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

export async function createRequest(
  userId: string,
  input: NewRequest,
): Promise<VacationRequest> {
  assertRealDate(input.startDate);
  assertRealDate(input.endDate);
  assertEndNotBeforeStart(input);
  const { APP_TIMEZONE } = validateStartupEnvironment();
  assertStartNotInPast(input.startDate, today(APP_TIMEZONE));

  const dataSource = await initializeDataSource();
  try {
    return await dataSource.transaction(async (manager) => {
      const blocking = await findBlockingRequests(manager, userId);
      if (blocking.some((existing) => rangesOverlap(existing, input))) {
        throw overlapError();
      }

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
  } catch (error) {
    if (isOverlapViolation(error)) {
      throw overlapError();
    }
    throw error;
  }
}

export async function listMyRequests(
  userId: string,
): Promise<VacationRequest[]> {
  const dataSource = await initializeDataSource();
  return findRequestsByUser(dataSource.manager, userId);
}
