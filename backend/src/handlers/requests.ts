import { Response } from "commoneventframework";
import type { APIGatewayProxyStructuredResultV2 } from "commoneventframework";
import type { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import type { User } from "../entities/User.js";
import type {
  VacationRequest,
  VacationStatus,
} from "../entities/VacationRequest.js";
import {
  cancelRequest,
  createRequest,
  decideRequest,
  listAllRequests,
  listMyRequests,
  updateRequest,
  type RequestInput,
} from "../services/vacationRequestService.js";
import { getHistory } from "../services/historyService.js";
import { exportRequest } from "../services/calendarExportService.js";
import type { RequestFilter } from "../repositories/vacationRequestRepository.js";
import { isUuid } from "../rules/isUuid.js";
import {
  decodeQuery,
  invalidInput,
  readJsonObject,
  requireUser,
} from "./input.js";

const MAX_REASON_LENGTH = 500;
const MAX_COMMENT_LENGTH = 500;
const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 50;
// Far beyond any real list, and keeps the offset a safe number.
const MAX_PAGE = 1_000_000;
const STATUSES: readonly string[] = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
] satisfies VacationStatus[];

type DecisionInput = {
  startDate: string;
  endDate: string;
  comment: string | null;
};

// Returns undefined unless the text is a whole number from 1 to max.
function parseCount(value: string, max: number): number | undefined {
  const count = /^\d+$/.test(value) ? Number(value) : 0;
  return count >= 1 && count <= max ? count : undefined;
}

export function parseListInput(event: CommonEvent): RequestFilter | Response {
  const query = event.queryStringParameters ?? {};
  const status = decodeQuery(query.status);
  const userId = decodeQuery(query.userId);
  const page = parseCount(decodeQuery(query.page) ?? "1", MAX_PAGE);
  const pageSize = parseCount(
    decodeQuery(query.pageSize) ?? String(DEFAULT_PAGE_SIZE),
    MAX_PAGE_SIZE,
  );

  if (status !== undefined && !STATUSES.includes(status)) {
    return invalidInput("Unknown status");
  }
  if (userId !== undefined && !isUuid(userId)) {
    return invalidInput("Invalid user id");
  }
  if (!page || !pageSize) {
    return invalidInput(
      `Page starts at 1 and page size is 1 to ${MAX_PAGE_SIZE}`,
    );
  }

  return {
    status: status as VacationStatus | undefined,
    userId,
    page,
    pageSize,
  };
}

export function parseDecisionInput(
  event: CommonEvent,
): DecisionInput | Response {
  const body = event.body ? readJsonObject(event) : {};
  if (!body) {
    return invalidInput("Body must be a JSON object");
  }
  const { startDate, endDate, comment } = body;
  if (typeof startDate !== "string" || typeof endDate !== "string") {
    return invalidInput("Start date and end date are required");
  }
  if (
    comment !== undefined &&
    comment !== null &&
    typeof comment !== "string"
  ) {
    return invalidInput("Comment must be text");
  }

  const trimmed = comment?.trim() || null;
  if (trimmed && trimmed.length > MAX_COMMENT_LENGTH) {
    return invalidInput(
      `Comment can be at most ${MAX_COMMENT_LENGTH} characters`,
    );
  }
  return { startDate, endDate, comment: trimmed };
}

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

export async function list(filter: RequestFilter): Promise<Response> {
  const { rows, total } = await listAllRequests(filter);
  return new Response(200, {
    items: rows.map(({ request, employeeName }) => ({
      ...toRequestView(request),
      employee: { id: request.userId, name: employeeName },
    })),
    page: filter.page,
    pageSize: filter.pageSize,
    total,
  });
}

async function decide(
  status: "APPROVED" | "REJECTED",
  input: DecisionInput,
  event: CommonEvent,
  user?: User,
): Promise<Response> {
  const id = event.pathParameters?.id ?? "";
  const request = await decideRequest(requireUser(user).id, id, status, input);
  return new Response(200, { request: toRequestView(request) });
}

export function approve(
  input: DecisionInput,
  event: CommonEvent,
  user?: User,
): Promise<Response> {
  return decide("APPROVED", input, event, user);
}

export function reject(
  input: DecisionInput,
  event: CommonEvent,
  user?: User,
): Promise<Response> {
  return decide("REJECTED", input, event, user);
}

export async function history(
  _input: unknown,
  event: CommonEvent,
  user?: User,
): Promise<Response> {
  const id = event.pathParameters?.id ?? "";
  const entries = await getHistory(requireUser(user), id);
  return new Response(200, { entries });
}

export async function ics(
  _input: unknown,
  event: CommonEvent,
  user?: User,
): Promise<APIGatewayProxyStructuredResultV2> {
  const id = event.pathParameters?.id ?? "";
  const { fileName, content } = await exportRequest(requireUser(user), id);
  // Not a CEF Response, which would turn the file into a JSON string.
  return {
    statusCode: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "no-store",
    },
    body: content,
  };
}
