import { Response } from "commoneventframework";
import type { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import type { User } from "../entities/User.js";
import { isUuid } from "../rules/isUuid.js";
import type { DateRange } from "../rules/vacationRules.js";
import {
  getCapacity,
  getRequestCapacity,
} from "../services/capacityService.js";
import { decodeQuery, invalidInput, requireUser } from "./input.js";

type CapacityInput = DateRange & { requestId?: string };

export function parseCapacityInput(
  event: CommonEvent,
): CapacityInput | Response {
  const query = event.queryStringParameters ?? {};
  const startDate = decodeQuery(query.from);
  const endDate = decodeQuery(query.to);
  const requestId = decodeQuery(query.requestId);

  if (!startDate || !endDate) {
    return invalidInput("Both from and to are required");
  }
  if (requestId !== undefined && !isUuid(requestId)) {
    return invalidInput("Invalid request id");
  }
  return { startDate, endDate, requestId };
}

export async function show(
  { requestId, ...range }: CapacityInput,
  _event: CommonEvent,
  user?: User,
): Promise<Response> {
  const { id } = requireUser(user);
  return new Response(200, await getCapacity(id, range, requestId));
}

export async function forRequest(
  _input: unknown,
  event: CommonEvent,
): Promise<Response> {
  const id = event.pathParameters?.id ?? "";
  return new Response(200, await getRequestCapacity(id));
}
