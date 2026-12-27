import { Response } from "commoneventframework";
import type { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import type { User } from "../entities/User.js";
import {
  getCapacity,
  getRequestCapacity,
} from "../services/capacityService.js";
import { requireUser, type RangeInput } from "./input.js";

export async function show(
  { requestId, ...range }: RangeInput,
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
