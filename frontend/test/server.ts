import { AxiosError, type AxiosAdapter } from "axios";
import { api } from "@/api/client";
import type { Role, User } from "@/api/types";

export function userWithRole(role: Role): User {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    name: "Test",
    email: "test@example.com",
    role,
    annualAllowance: 20,
  };
}

// Replaces only the network, so the real client and interceptors still run.
export function respondWith(
  reply: (
    url: string,
    // The body as it was sent, as JSON text.
    body: unknown,
  ) => {
    status: number;
    data?: unknown;
    headers?: Record<string, string>;
  },
): void {
  const adapter: AxiosAdapter = (config) => {
    const { status, data, headers = {} } = reply(config.url ?? "", config.data);
    const response = { status, data, statusText: "", headers, config };
    return status < 400
      ? Promise.resolve(response)
      : Promise.reject(
          new AxiosError("failed", undefined, config, null, response),
        );
  };
  api.defaults.adapter = adapter;
}
