import type { DataSource } from "typeorm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { validateTestEnvironment } from "../src/config/env.js";
import { initializeDataSource } from "../src/data-source.js";
import type { User } from "../src/entities/User.js";
import type { VacationStatus } from "../src/entities/VacationRequest.js";
import { send } from "./http.js";
import {
  addRequest,
  addUser,
  cookieFor,
  expectError,
  json,
} from "./fixtures.js";

let dataSource: DataSource;
let dana: User;
let yossi: User;
let validator: User;

type Item = { id: string; reason?: string | null };

// The range used by most tests: the month of April.
const APRIL = { from: "2099-04-01", to: "2099-04-30" };

const calendar = (query: Record<string, string>, user: User = dana) =>
  send("/calendar", "GET", { query, cookie: cookieFor(user) });

async function items(user: User = dana): Promise<Item[]> {
  const response = await calendar(APRIL, user);
  expect(response.statusCode).toBe(200);
  return json<{ items: Item[] }>(response).items;
}

beforeAll(async () => {
  const env = validateTestEnvironment();
  dataSource = await initializeDataSource(env.TEST_DB_NAME);
  await dataSource.runMigrations();
});

beforeEach(async () => {
  await dataSource.query(
    'TRUNCATE TABLE "notifications", "request_history", "vacation_requests", "users" CASCADE',
  );
  dana = await addUser("dana", "REQUESTER");
  yossi = await addUser("yossi", "REQUESTER");
  validator = await addUser("validator", "VALIDATOR");
});

afterAll(async () => {
  if (dataSource?.isInitialized) {
    await dataSource.destroy();
  }
});

describe("GET /calendar range", () => {
  it.each([
    ["inside the range", "2099-04-10", "2099-04-12"],
    ["crossing the start", "2099-03-30", "2099-04-02"],
    ["crossing the end", "2099-04-29", "2099-05-03"],
    ["covering the whole range", "2099-03-01", "2099-05-31"],
    ["ending on the first day", "2099-03-28", "2099-04-01"],
    ["starting on the last day", "2099-04-30", "2099-05-02"],
  ])("returns a vacation %s", async (_name, startDate, endDate) => {
    const saved = await addRequest(dana, startDate, endDate);
    expect((await items()).map((item) => item.id)).toEqual([saved.id]);
  });

  it.each([
    ["ending the day before", "2099-03-28", "2099-03-31"],
    ["starting the day after", "2099-05-01", "2099-05-02"],
  ])("leaves out a vacation %s", async (_name, startDate, endDate) => {
    await addRequest(dana, startDate, endDate);
    expect(await items()).toEqual([]);
  });

  it.each<[VacationStatus, number]>([
    ["PENDING", 1],
    ["APPROVED", 1],
    ["REJECTED", 0],
    ["CANCELLED", 0],
  ])("returns %s requests %i times", async (status, count) => {
    await addRequest(dana, "2099-04-10", "2099-04-12", status);
    expect(await items()).toHaveLength(count);
  });

  it("returns complete items ordered by start date and employee name", async () => {
    const later = await addRequest(dana, "2099-04-20", "2099-04-20");
    const second = await addRequest(yossi, "2099-04-10", "2099-04-11");
    const first = await addRequest(
      dana,
      "2099-04-10",
      "2099-04-13",
      "APPROVED",
      "Trip",
    );

    const result = await items();

    expect(result.map((item) => item.id)).toEqual([
      first.id,
      second.id,
      later.id,
    ]);
    expect(result[0]).toStrictEqual({
      id: first.id,
      employee: { id: dana.id, name: "dana" },
      startDate: "2099-04-10",
      endDate: "2099-04-13",
      days: 4,
      status: "APPROVED",
      reason: "Trip",
    });
  });
});

describe("GET /calendar reason", () => {
  beforeEach(async () => {
    await addRequest(dana, "2099-04-10", "2099-04-12", "APPROVED", "Private");
  });

  it.each([
    ["the owner", () => dana],
    ["a validator", () => validator],
  ])("is sent to %s", async (_who, viewer) => {
    expect((await items(viewer()))[0]?.reason).toBe("Private");
  });

  it("is left out for a teammate", async () => {
    const response = await calendar(APRIL, yossi);
    expect(json<{ items: Item[] }>(response).items[0]).not.toHaveProperty(
      "reason",
    );
    expect(response.body).not.toContain("Private");
  });
});

describe("GET /calendar input", () => {
  it.each<[Record<string, string>, string]>([
    [{}, "INVALID_INPUT"],
    [{ from: "2099-04-01" }, "INVALID_INPUT"],
    [{ to: "2099-04-01" }, "INVALID_INPUT"],
    [{ from: "2099-02-30", to: "2099-03-10" }, "INVALID_DATE"],
    [{ from: "2099-04-02", to: "2099-04-01" }, "END_BEFORE_START"],
    [{ from: "2099-01-01", to: "2099-03-04" }, "RANGE_TOO_LONG"],
  ])("refuses %j", async (query, code) => {
    expectError(await calendar(query), 400, code);
  });

  it("allows exactly 62 days", async () => {
    const response = await calendar({ from: "2099-01-01", to: "2099-03-03" });
    expect(response.statusCode).toBe(200);
  });

  it("needs a login", async () => {
    const response = await send("/calendar", "GET", { query: APRIL });
    expectError(response, 401, "UNAUTHORIZED");
  });
});
