import { Response } from "commoneventframework";
import type { CommonEvent } from "commoneventframework/dist/types/commonEvent";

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
