import { Response } from "commoneventframework";
import type { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import type { User } from "../entities/User.js";
import { AppError } from "../errors/AppError.js";
import type { DateRange } from "../rules/vacationRules.js";
import { getCalendar } from "../services/calendarService.js";
import { decodeQuery, invalidInput } from "./input.js";

export function parseCalendarInput(event: CommonEvent): DateRange | Response {
  const query = event.queryStringParameters ?? {};
  const startDate = decodeQuery(query.from);
  const endDate = decodeQuery(query.to);

  if (!startDate || !endDate) {
    return invalidInput("Both from and to are required");
  }
  return { startDate, endDate };
}

export async function show(
  range: DateRange,
  _event: CommonEvent,
  user?: User,
): Promise<Response> {
  // The pipeline has already authenticated the caller; this narrows the type.
  if (!user) {
    throw new AppError(401, "UNAUTHORIZED", "Not logged in");
  }
  return new Response(200, { items: await getCalendar(user, range) });
}
