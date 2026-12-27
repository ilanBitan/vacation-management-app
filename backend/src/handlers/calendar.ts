import { Response } from "commoneventframework";
import type { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import type { User } from "../entities/User.js";
import type { DateRange } from "../rules/vacationRules.js";
import { getCalendar } from "../services/calendarService.js";
import { decodeQuery, invalidInput, requireUser } from "./input.js";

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
  return new Response(200, {
    items: await getCalendar(requireUser(user), range),
  });
}
