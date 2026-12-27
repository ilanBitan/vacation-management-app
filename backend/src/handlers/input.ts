import { Response } from "commoneventframework";
import type { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import type { User } from "../entities/User.js";
import { AppError } from "../errors/AppError.js";
import { isUuid } from "../rules/isUuid.js";
import type { DateRange } from "../rules/vacationRules.js";

// Returns undefined unless the body is a JSON object.
export function readJsonObject(
  event: CommonEvent,
): Record<string, unknown> | undefined {
  if (typeof event.body !== "string") {
    return undefined;
  }

  try {
    const body: unknown = JSON.parse(event.body);
    return typeof body === "object" && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : undefined;
  } catch {
    return undefined;
  }
}

export function invalidInput(message: string): Response {
  return new Response(400, { error: { code: "INVALID_INPUT", message } });
}

// The CEF local server leaves query values URL-encoded.
export function decodeQuery(value: string | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

// The pipeline has already authenticated the caller; this narrows the type.
export function requireUser(user: User | undefined): User {
  if (!user) {
    throw new AppError(401, "UNAUTHORIZED", "Not logged in");
  }
  return user;
}

// Chosen dates, and the request being edited if there is one.
export type RangeInput = DateRange & { requestId?: string };

export function parseRangeInput(event: CommonEvent): RangeInput | Response {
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
