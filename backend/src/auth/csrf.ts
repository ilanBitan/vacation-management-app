import type { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import { AppError } from "../errors/AppError.js";

const protectedMethods = new Set(["POST", "PUT", "DELETE"]);

export function assertCsrfHeader(event: CommonEvent): void {
  if (!protectedMethods.has(event.method.toUpperCase())) {
    return;
  }

  const requestedWith = Object.entries(event.headers ?? {}).find(
    ([headerName]) => headerName.toLowerCase() === "x-requested-with",
  )?.[1];

  if (requestedWith !== "XMLHttpRequest") {
    throw new AppError(
      403,
      "CSRF_REQUIRED",
      "X-Requested-With header is required",
    );
  }
}
