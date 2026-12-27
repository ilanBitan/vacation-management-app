import { Response } from "commoneventframework";
import type { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import type { User } from "../entities/User.js";
import type { VacationRequest } from "../entities/VacationRequest.js";
import { AppError } from "../errors/AppError.js";
import {
  cancelRequest,
  createRequest,
  listMyRequests,
  updateRequest,
  type RequestInput,
} from "../services/vacationRequestService.js";
import { invalidInput, readJsonObject } from "./input.js";

const MAX_REASON_LENGTH = 500;

export function parseRequestInput(event: CommonEvent): RequestInput | Response {
  const body = readJsonObject(event);
  const { startDate, endDate, reason } = body ?? {};

  if (typeof startDate !== "string" || typeof endDate !== "string") {
    return invalidInput("Start date and end date are required");
  }
  if (reason !== undefined && reason !== null && typeof reason !== "string") {
    return invalidInput("Reason must be text");
  }

  const trimmedReason = reason?.trim() || null;
  if (trimmedReason && trimmedReason.length > MAX_REASON_LENGTH) {
    return invalidInput(
      `Reason can be at most ${MAX_REASON_LENGTH} characters`,
    );
  }

  return { startDate, endDate, reason: trimmedReason };
}

function toRequestView(request: VacationRequest) {
  return {
    id: request.id,
    startDate: request.startDate,
    endDate: request.endDate,
    reason: request.reason,
    status: request.status,
    decisionComment: request.decisionComment,
    decidedAt: request.decidedAt,
    createdAt: request.createdAt,
  };
}

// The pipeline has already authenticated the caller; this narrows the type.
function requireUser(user: User | undefined): User {
  if (!user) {
    throw new AppError(401, "UNAUTHORIZED", "Not logged in");
  }
  return user;
}

export async function create(
  input: RequestInput,
  _event: CommonEvent,
  user?: User,
): Promise<Response> {
  const request = await createRequest(requireUser(user).id, input);
  return new Response(201, { request: toRequestView(request) });
}

export async function update(
  input: RequestInput,
  event: CommonEvent,
  user?: User,
): Promise<Response> {
  const id = event.pathParameters?.id ?? "";
  const request = await updateRequest(requireUser(user).id, id, input);
  return new Response(200, { request: toRequestView(request) });
}

export async function cancel(
  _input: unknown,
  event: CommonEvent,
  user?: User,
): Promise<Response> {
  const id = event.pathParameters?.id ?? "";
  const request = await cancelRequest(requireUser(user).id, id);
  return new Response(200, { request: toRequestView(request) });
}

export async function mine(
  _input: unknown,
  _event: CommonEvent,
  user?: User,
): Promise<Response> {
  const requests = await listMyRequests(requireUser(user).id);
  return new Response(200, { requests: requests.map(toRequestView) });
}
