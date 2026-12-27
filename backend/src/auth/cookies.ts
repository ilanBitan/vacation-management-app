import type { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import { validateStartupEnvironment } from "../config/env.js";

export const AUTH_COOKIE_NAME = "vacation_session";

export function readCookie(
  event: CommonEvent,
  name: string,
): string | undefined {
  const eventCookies = event.cookies;
  if (
    eventCookies &&
    Object.values(eventCookies).some((value) => Boolean(value))
  ) {
    return eventCookies[name];
  }

  const cookieHeader = Object.entries(event.headers ?? {}).find(
    ([headerName]) => headerName.toLowerCase() === "cookie",
  )?.[1];
  if (!cookieHeader) {
    return undefined;
  }

  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) {
      continue;
    }
    if (part.slice(0, separator).trim() === name) {
      return part.slice(separator + 1).trim();
    }
  }
  return undefined;
}

function secureAttribute(): string {
  return validateStartupEnvironment().COOKIE_SECURE ? "; Secure" : "";
}

export function authCookie(token: string): string {
  const { JWT_EXPIRES_IN_SECONDS } = validateStartupEnvironment();
  return `${AUTH_COOKIE_NAME}=${token}; HttpOnly${secureAttribute()}; SameSite=Strict; Path=/; Max-Age=${JWT_EXPIRES_IN_SECONDS}`;
}

export function clearedAuthCookie(): string {
  return `${AUTH_COOKIE_NAME}=; HttpOnly${secureAttribute()}; SameSite=Strict; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`;
}
