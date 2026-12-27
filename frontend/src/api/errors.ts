import { isAxiosError } from "axios";

type ErrorBody = { error?: { message?: unknown } };

// Shows the server's own message, because the server is the judge of the rules.
export function errorMessage(error: unknown): string {
  const message = isAxiosError<ErrorBody>(error)
    ? error.response?.data?.error?.message
    : undefined;
  return typeof message === "string"
    ? message
    : "Cannot reach the server. Please try again.";
}
