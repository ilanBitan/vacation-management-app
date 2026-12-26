import { Response } from "commoneventframework";
import { AppError } from "./AppError.js";

export function mapErrorResponse(error: unknown): Response {
  if (error instanceof AppError) {
    return new Response(error.status, {
      error: {
        code: error.code,
        message: error.message,
      },
    });
  }

  console.error("Unhandled application error", error);
  return new Response(500, {
    error: {
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred",
    },
  });
}
