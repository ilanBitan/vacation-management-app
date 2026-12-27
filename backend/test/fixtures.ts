import type { APIGatewayProxyStructuredResultV2 } from "commoneventframework";
import { afterAll, afterEach, beforeAll, beforeEach, expect, vi } from "vitest";
import { AUTH_COOKIE_NAME } from "../src/auth/cookies.js";
import { createAuthToken } from "../src/auth/jwt.js";
import { validateTestEnvironment } from "../src/config/env.js";
import { today } from "../src/config/today.js";
import { getDataSource, initializeDataSource } from "../src/data-source.js";
import { User, type UserRole } from "../src/entities/User.js";
import {
  VacationRequest,
  type VacationStatus,
} from "../src/entities/VacationRequest.js";
import { addDays } from "../src/rules/dates.js";

// Connects to the test database and empties it before every test.
export function useTestDatabase(): void {
  beforeAll(async () => {
    const { TEST_DB_NAME } = validateTestEnvironment();
    const dataSource = await initializeDataSource(TEST_DB_NAME);
    await dataSource.runMigrations();
  });
  beforeEach(async () => {
    await getDataSource().query(
      'TRUNCATE TABLE "notifications", "request_history", "vacation_requests", "users" CASCADE',
    );
  });
  afterAll(async () => {
    await getDataSource().destroy();
  });
}

// Lets a test use fixed dates that are within two years of "today". Only Date
// is faked, so timers and the database connection behave as usual.
export function pretendTodayIs(day: string): void {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(`${day}T12:00:00Z`) });
  });
  afterEach(() => {
    vi.useRealTimers();
  });
}

export const daysFromToday = (days: number) =>
  addDays(today(validateTestEnvironment().APP_TIMEZONE), days);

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
