import type { APIGatewayProxyStructuredResultV2 } from "commoneventframework";
import { expect } from "vitest";
import { AUTH_COOKIE_NAME } from "../src/auth/cookies.js";
import { createAuthToken } from "../src/auth/jwt.js";
import { getDataSource } from "../src/data-source.js";
import { User, type UserRole } from "../src/entities/User.js";
import {
  VacationRequest,
  type VacationStatus,
} from "../src/entities/VacationRequest.js";

export function addUser(name: string, role: UserRole): Promise<User> {
  return getDataSource()
    .getRepository(User)
    .save({
      name,
      email: `${name}@example.com`,
      passwordHash: "not-used",
      role,
      annualAllowance: 20,
    });
}

export function addRequest(
  user: User,
  startDate: string,
  endDate: string,
  status: VacationStatus = "PENDING",
  reason: string | null = null,
): Promise<VacationRequest> {
  return getDataSource()
    .getRepository(VacationRequest)
    .save({ userId: user.id, startDate, endDate, status, reason });
}

export const cookieFor = (user: User) =>
  `${AUTH_COOKIE_NAME}=${createAuthToken(user.id)}`;

export const json = <T>(response: APIGatewayProxyStructuredResultV2): T =>
  JSON.parse(response.body ?? "") as T;

export function expectError(
  response: APIGatewayProxyStructuredResultV2,
  status: number,
  code: string,
): void {
  expect(response.statusCode).toBe(status);
  expect(json<{ error: { code: string } }>(response).error.code).toBe(code);
}
