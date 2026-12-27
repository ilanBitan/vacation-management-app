import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { APIGatewayProxyStructuredResultV2 } from "commoneventframework";
import { DataSource } from "typeorm";
import { AUTH_COOKIE_NAME } from "../src/auth/cookies.js";
import { createAuthToken } from "../src/auth/jwt.js";
import { validateTestEnvironment } from "../src/config/env.js";
import { today } from "../src/config/today.js";
import { initializeDataSource } from "../src/data-source.js";
import { RequestHistory } from "../src/entities/RequestHistory.js";
import { User, type UserRole } from "../src/entities/User.js";
import {
  VacationRequest,
  type VacationStatus,
} from "../src/entities/VacationRequest.js";
import { send } from "./http.js";

let dataSource: DataSource;
let timeZone: string;
let requester: User;
let other: User;
let validator: User;

function addUser(name: string, role: UserRole): Promise<User> {
  return dataSource.getRepository(User).save({
    name,
    email: `${name}@example.com`,
    passwordHash: "not-used",
    role,
    annualAllowance: 20,
  });
}

function addRequest(
  user: User,
  startDate: string,
  endDate: string,
  status: VacationStatus = "PENDING",
): Promise<VacationRequest> {
  return dataSource
    .getRepository(VacationRequest)
    .save({ userId: user.id, startDate, endDate, status, reason: null });
}

const cookieFor = (user: User) =>
  `${AUTH_COOKIE_NAME}=${createAuthToken(user.id)}`;

function create(body: object, user: User = requester) {
  return send("/requests", "POST", {
    body: JSON.stringify(body),
    cookie: cookieFor(user),
  });
}

const dates = (startDate: string, endDate: string) => ({ startDate, endDate });

function daysFromToday(days: number): string {
  const date = new Date(`${today(timeZone)}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

type ResponseBody = {
  error: { code: string };
  request: { id: string };
  requests: { id: string }[];
};

const json = (response: APIGatewayProxyStructuredResultV2) =>
  JSON.parse(response.body ?? "") as ResponseBody;

function expectError(
  response: APIGatewayProxyStructuredResultV2,
  status: number,
  code: string,
): void {
  expect(response.statusCode).toBe(status);
  expect(json(response).error.code).toBe(code);
}

const requestRows = () => dataSource.getRepository(VacationRequest).find();
const historyRows = () => dataSource.getRepository(RequestHistory).find();

async function waitForBlockedQuery(): Promise<void> {
  for (let attempt = 0; attempt < 200; attempt++) {
    const rows: { count: number }[] = await dataSource.query(
      "SELECT count(*)::int AS count FROM pg_locks WHERE NOT granted",
    );
    if (rows[0] && rows[0].count > 0) {
      return;
    }
    await new Promise((done) => setTimeout(done, 25));
  }
  throw new Error("The request never waited for the other transaction");
}

beforeAll(async () => {
  const env = validateTestEnvironment();
  timeZone = env.APP_TIMEZONE;
  dataSource = await initializeDataSource(env.TEST_DB_NAME);
  await dataSource.runMigrations();
});

beforeEach(async () => {
  await dataSource.query(
    'TRUNCATE TABLE "notifications", "request_history", "vacation_requests", "users" CASCADE',
  );
  requester = await addUser("requester", "REQUESTER");
  other = await addUser("other", "REQUESTER");
  validator = await addUser("validator", "VALIDATOR");
});

afterAll(async () => {
  if (dataSource?.isInitialized) {
    await dataSource.destroy();
  }
});

describe("POST /requests", () => {
  it("saves a PENDING request and its history row", async () => {
    const response = await create({
      ...dates("2099-03-30", "2099-04-02"),
      reason: "  Family trip  ",
    });

    expect(response.statusCode).toBe(201);
    const rows = await requestRows();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      userId: requester.id,
      startDate: "2099-03-30",
      endDate: "2099-04-02",
      reason: "Family trip",
      status: "PENDING",
      decisionComment: null,
      decidedBy: null,
      decidedAt: null,
    });
    expect(json(response).request).toMatchObject({
      id: rows[0]?.id,
      startDate: "2099-03-30",
      endDate: "2099-04-02",
      reason: "Family trip",
      status: "PENDING",
    });
    const history = await historyRows();
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      requestId: rows[0]?.id,
      actorId: requester.id,
      action: "CREATED",
      details: { startDate: "2099-03-30", endDate: "2099-04-02" },
    });
  });

  it("allows a one-day vacation", async () => {
    const response = await create(dates("2099-03-10", "2099-03-10"));
    expect(response.statusCode).toBe(201);
  });

  it("allows a start date of today", async () => {
    const response = await create(dates(daysFromToday(0), daysFromToday(1)));
    expect(response.statusCode).toBe(201);
  });

  it.each([undefined, null, "   "])(
    "stores reason %j as null",
    async (reason) => {
      const response = await create({
        ...dates("2099-03-10", "2099-03-11"),
        reason,
      });
      expect(response.statusCode).toBe(201);
      expect((await requestRows())[0]?.reason).toBeNull();
    },
  );

  it("allows a reason of exactly 500 characters", async () => {
    const response = await create({
      ...dates("2099-03-10", "2099-03-11"),
      reason: "a".repeat(500),
    });
    expect(response.statusCode).toBe(201);
  });

  it.each([
    ["START_IN_PAST", () => dates(daysFromToday(-1), daysFromToday(1))],
    ["END_BEFORE_START", () => dates("2099-03-11", "2099-03-10")],
    ["INVALID_DATE", () => dates("2099-02-30", "2099-03-10")],
    ["INVALID_DATE", () => dates("2099-03-10", "soon")],
    ["INVALID_INPUT", () => ({ startDate: "2099-03-10" })],
    ["INVALID_INPUT", () => ({ startDate: 20990310, endDate: "2099-03-10" })],
    [
      "INVALID_INPUT",
      () => ({ ...dates("2099-03-10", "2099-03-11"), reason: 5 }),
    ],
    [
      "INVALID_INPUT",
      () => ({
        ...dates("2099-03-10", "2099-03-11"),
        reason: "a".repeat(501),
      }),
    ],
  ])("refuses with 400 %s", async (code, body) => {
    expectError(await create(body()), 400, code);
    expect(await requestRows()).toHaveLength(0);
    expect(await historyRows()).toHaveLength(0);
  });

  it("ignores a userId in the body", async () => {
    const response = await create({
      ...dates("2099-03-10", "2099-03-11"),
      userId: other.id,
    });
    expect(response.statusCode).toBe(201);
    expect((await requestRows())[0]?.userId).toBe(requester.id);
  });

  it("refuses without a login", async () => {
    const response = await send("/requests", "POST", {
      body: JSON.stringify(dates("2099-03-10", "2099-03-11")),
    });
    expectError(response, 401, "UNAUTHORIZED");
    expect(await requestRows()).toHaveLength(0);
  });

  it.each([
    ["a valid body", dates("2099-03-10", "2099-03-11")],
    ["an invalid body", {}],
  ])("refuses a validator with %s", async (_name, body) => {
    expectError(await create(body, validator), 403, "FORBIDDEN");
    expect(await requestRows()).toHaveLength(0);
  });

  it.each(["PENDING", "APPROVED"] as const)(
    "refuses one shared day with a %s request",
    async (status) => {
      await addRequest(requester, "2099-03-10", "2099-03-15", status);

      const response = await create(dates("2099-03-15", "2099-03-20"));

      expectError(response, 409, "OVERLAP");
      expect(await requestRows()).toHaveLength(1);
      expect(await historyRows()).toHaveLength(0);
    },
  );

  it.each(["REJECTED", "CANCELLED"] as const)(
    "allows the same dates as a %s request",
    async (status) => {
      await addRequest(requester, "2099-03-10", "2099-03-15", status);

      const response = await create(dates("2099-03-10", "2099-03-15"));

      expect(response.statusCode).toBe(201);
    },
  );

  it.each([
    ["2099-03-05", "2099-03-09"],
    ["2099-03-16", "2099-03-20"],
  ])("allows the adjacent days %s to %s", async (start, end) => {
    await addRequest(requester, "2099-03-10", "2099-03-15", "APPROVED");
    expect((await create(dates(start, end))).statusCode).toBe(201);
  });

  it("allows dates another user has booked", async () => {
    await addRequest(other, "2099-03-10", "2099-03-15", "APPROVED");
    const response = await create(dates("2099-03-10", "2099-03-15"));
    expect(response.statusCode).toBe(201);
  });

  it("creates only one of two identical simultaneous requests", async () => {
    const body = dates("2099-03-10", "2099-03-15");

    const responses = await Promise.all([create(body), create(body)]);

    expect(responses.map((r) => r.statusCode).sort()).toEqual([201, 409]);
    const refused = responses.find((r) => r.statusCode === 409);
    expect(json(refused!).error.code).toBe("OVERLAP");
    expect(await requestRows()).toHaveLength(1);
    expect(await historyRows()).toHaveLength(1);
  });

  it("refuses an overlap even without the database constraint", async () => {
    await addRequest(requester, "2099-03-10", "2099-03-15");
    const [constraint]: { definition: string }[] = await dataSource.query(
      "SELECT pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE conname = 'vacation_requests_no_overlap'",
    );
    await dataSource.query(
      "ALTER TABLE vacation_requests DROP CONSTRAINT vacation_requests_no_overlap",
    );
    try {
      const response = await create(dates("2099-03-12", "2099-03-13"));

      expectError(response, 409, "OVERLAP");
      expect(await requestRows()).toHaveLength(1);
    } finally {
      // Emptied first, so a failing test cannot stop the constraint returning.
      await dataSource.query("TRUNCATE TABLE vacation_requests CASCADE");
      await dataSource.query(
        `ALTER TABLE vacation_requests ADD CONSTRAINT vacation_requests_no_overlap ${constraint?.definition}`,
      );
    }
  });

  it("returns 409 OVERLAP when only the database constraint sees the other request", async () => {
    const otherTransaction = dataSource.createQueryRunner();
    await otherTransaction.startTransaction();
    try {
      // Uncommitted, so the service check cannot see it.
      await otherTransaction.manager.insert(VacationRequest, {
        userId: requester.id,
        startDate: "2099-03-10",
        endDate: "2099-03-15",
        status: "PENDING",
      });
      const pending = create(dates("2099-03-12", "2099-03-13"));
      await waitForBlockedQuery();
      await otherTransaction.commitTransaction();

      expectError(await pending, 409, "OVERLAP");
      expect(await requestRows()).toHaveLength(1);
      expect(await historyRows()).toHaveLength(0);
    } finally {
      if (otherTransaction.isTransactionActive) {
        await otherTransaction.rollbackTransaction();
      }
      await otherTransaction.release();
    }
  });

  it("saves no request when the history row fails", async () => {
    await dataSource.query(`
      CREATE FUNCTION fail_history() RETURNS trigger LANGUAGE plpgsql
      AS $$ BEGIN RAISE EXCEPTION 'history failed'; END $$
    `);
    await dataSource.query(`
      CREATE TRIGGER fail_history BEFORE INSERT ON request_history
      FOR EACH ROW EXECUTE FUNCTION fail_history()
    `);
    try {
      const response = await create(dates("2099-03-10", "2099-03-11"));

      expectError(response, 500, "INTERNAL_ERROR");
      expect(await requestRows()).toHaveLength(0);
    } finally {
      await dataSource.query("DROP FUNCTION fail_history() CASCADE");
    }
  });
});

describe("GET /requests/mine", () => {
  const mine = (user: User) =>
    send("/requests/mine", "GET", { cookie: cookieFor(user) });

  it("returns only my requests, newest start date first", async () => {
    const early = await addRequest(requester, "2099-01-10", "2099-01-11");
    const late = await addRequest(requester, "2099-05-10", "2099-05-11");
    const middle = await addRequest(
      requester,
      "2099-03-10",
      "2099-03-11",
      "REJECTED",
    );
    await addRequest(other, "2099-04-10", "2099-04-11");

    const response = await mine(requester);

    expect(response.statusCode).toBe(200);
    expect(json(response).requests.map((r) => r.id)).toEqual([
      late.id,
      middle.id,
      early.id,
    ]);
  });

  it("refuses without a login", async () => {
    expectError(await send("/requests/mine", "GET"), 401, "UNAUTHORIZED");
  });

  it("refuses a validator", async () => {
    expectError(await mine(validator), 403, "FORBIDDEN");
  });
});

function edit(id: string, body: object, user: User = requester) {
  return send(`/requests/${id}`, "PUT", {
    body: JSON.stringify(body),
    cookie: cookieFor(user),
  });
}

function cancel(id: string, user: User = requester) {
  return send(`/requests/${id}/cancel`, "POST", { cookie: cookieFor(user) });
}

const actions = [
  ["edit", (id: string, user?: User) => edit(id, newDates, user)],
  ["cancel", cancel],
] as const;
const newDates = dates("2099-04-10", "2099-04-12");

const storedRequest = (id: string) =>
  dataSource.getRepository(VacationRequest).findOneByOrFail({ id });

const addOwnRequest = (status: VacationStatus = "PENDING") =>
  addRequest(requester, "2099-03-10", "2099-03-15", status);

describe("PUT /requests/:id", () => {
  it("changes the request and records old and new dates, without the reason", async () => {
    const { id } = await addOwnRequest();

    const response = await edit(id, { ...newDates, reason: " Wedding " });

    expect(response.statusCode).toBe(200);
    expect(json(response).request).toMatchObject({ id, ...newDates });
    expect(await storedRequest(id)).toMatchObject({
      userId: requester.id,
      ...newDates,
      reason: "Wedding",
      status: "PENDING",
    });
    const history = await historyRows();
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      requestId: id,
      actorId: requester.id,
      action: "UPDATED",
    });
    expect(history[0]?.details).toEqual({
      from: dates("2099-03-10", "2099-03-15"),
      to: newDates,
      reasonChanged: true,
    });
  });

  it("records a change of reason only", async () => {
    const { id } = await addOwnRequest();

    await edit(id, {
      ...dates("2099-03-10", "2099-03-15"),
      reason: "Private",
    });

    expect((await historyRows())[0]?.details).toEqual({
      from: dates("2099-03-10", "2099-03-15"),
      to: dates("2099-03-10", "2099-03-15"),
      reasonChanged: true,
    });
  });

  it("allows dates that overlap the request being edited", async () => {
    const { id } = await addOwnRequest();

    const response = await edit(id, dates("2099-03-12", "2099-03-18"));

    expect(response.statusCode).toBe(200);
    expect(await storedRequest(id)).toMatchObject(
      dates("2099-03-12", "2099-03-18"),
    );
  });

  it.each([
    ["OVERLAP", 409, dates("2099-04-01", "2099-04-05")],
    ["START_IN_PAST", 400, dates("2020-01-01", "2099-03-15")],
    ["END_BEFORE_START", 400, dates("2099-03-15", "2099-03-14")],
    ["INVALID_DATE", 400, dates("2099-02-30", "2099-03-15")],
    ["INVALID_INPUT", 400, { startDate: "2099-03-10" }],
  ])("refuses with %s and changes nothing", async (code, status, body) => {
    const { id } = await addOwnRequest();
    await addRequest(requester, "2099-04-05", "2099-04-08", "APPROVED");

    expectError(await edit(id, body), status, code);

    expect(await storedRequest(id)).toMatchObject(
      dates("2099-03-10", "2099-03-15"),
    );
    expect(await historyRows()).toHaveLength(0);
  });
});

describe("POST /requests/:id/cancel", () => {
  it("keeps the row as CANCELLED, records it and frees the dates", async () => {
    const { id } = await addOwnRequest();

    const response = await cancel(id);

    expect(response.statusCode).toBe(200);
    expect((await storedRequest(id)).status).toBe("CANCELLED");
    const history = await historyRows();
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      requestId: id,
      actorId: requester.id,
      action: "CANCELLED",
    });
    expect(history[0]?.details).toEqual(dates("2099-03-10", "2099-03-15"));
    const again = await create(dates("2099-03-10", "2099-03-15"));
    expect(again.statusCode).toBe(201);
  });

  it("cancels a PENDING request whose start date has passed", async () => {
    const { id } = await addRequest(requester, "2020-01-01", "2020-01-03");

    expect((await cancel(id)).statusCode).toBe(200);
    expect((await storedRequest(id)).status).toBe("CANCELLED");
  });
});

describe.each(actions)("who and when may %s", (_name, act) => {
  async function expectRefused(
    id: string,
    response: APIGatewayProxyStructuredResultV2,
    status: number,
    code: string,
    storedStatus: VacationStatus = "PENDING",
  ) {
    expectError(response, status, code);
    expect(await storedRequest(id)).toMatchObject({
      ...dates("2099-03-10", "2099-03-15"),
      status: storedStatus,
    });
    expect(await historyRows()).toHaveLength(0);
  }

  it("refuses another requester", async () => {
    const { id } = await addOwnRequest();
    await expectRefused(id, await act(id, other), 403, "NOT_OWNER");
  });

  it("answers 403, not 409, for another user's decided request", async () => {
    const { id } = await addOwnRequest("APPROVED");
    const response = await act(id, other);
    await expectRefused(id, response, 403, "NOT_OWNER", "APPROVED");
  });

  it("refuses a validator", async () => {
    const { id } = await addOwnRequest();
    await expectRefused(id, await act(id, validator), 403, "FORBIDDEN");
  });

  it.each(["APPROVED", "REJECTED", "CANCELLED"] as const)(
    "refuses a %s request",
    async (status) => {
      const { id } = await addOwnRequest(status);
      await expectRefused(id, await act(id), 409, "NOT_PENDING", status);
    },
  );

  it.each(["00000000-0000-4000-8000-000000000000", "not-a-uuid"])(
    "answers 404 for the id %s",
    async (id) => {
      expectError(await act(id), 404, "NOT_FOUND");
    },
  );

  it("refuses without a login", async () => {
    const { id } = await addOwnRequest();
    const response =
      _name === "edit"
        ? await send(`/requests/${id}`, "PUT", {
            body: JSON.stringify(newDates),
          })
        : await send(`/requests/${id}/cancel`, "POST");
    await expectRefused(id, response, 401, "UNAUTHORIZED");
  });

  it("answers 409 when the request is approved between the read and the update", async () => {
    const { id } = await addOwnRequest();
    const validatorTransaction = dataSource.createQueryRunner();
    await validatorTransaction.startTransaction();
    try {
      // Uncommitted: the service still reads PENDING, then waits for the row.
      await validatorTransaction.manager.update(VacationRequest, id, {
        status: "APPROVED",
      });
      const pending = act(id);
      await waitForBlockedQuery();
      await validatorTransaction.commitTransaction();

      await expectRefused(id, await pending, 409, "NOT_PENDING", "APPROVED");
    } finally {
      if (validatorTransaction.isTransactionActive) {
        await validatorTransaction.rollbackTransaction();
      }
      await validatorTransaction.release();
    }
  });
});
