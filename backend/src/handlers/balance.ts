import { Response } from "commoneventframework";
import type { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import type { User } from "../entities/User.js";
import {
  getBalances,
  getCost,
  getRequestBalance,
} from "../services/balanceService.js";
import { requireUser, type RangeInput } from "./input.js";

export async function show(
  _input: unknown,
  _event: CommonEvent,
  user?: User,
): Promise<Response> {
  return new Response(200, { balances: await getBalances(requireUser(user)) });
}

export async function cost(
  { requestId, ...range }: RangeInput,
  _event: CommonEvent,
  user?: User,
): Promise<Response> {
  const years = await getCost(requireUser(user), range, requestId);
  return new Response(200, { years });
}

export async function forRequest(
  _input: unknown,
  event: CommonEvent,
): Promise<Response> {
  const id = event.pathParameters?.id ?? "";
  return new Response(200, { years: await getRequestBalance(id) });
}
