import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { DataSource, QueryFailedError } from "typeorm";
import { initializeDataSource } from "../src/data-source.js";
import { validateTestEnvironment } from "../src/config/env.js";
import { seedDatabase } from "../src/seeds/seed.js";
import { User } from "../src/entities/User.js";
import { today } from "../src/config/today.js";
import { RequestHistory } from "../src/entities/RequestHistory.js";
import { VacationRequest } from "../src/entities/VacationRequest.js";
import { addDays } from "../src/rules/dates.js";
import { demoRequestId } from "../src/seeds/demoRequests.js";

let dataSource: DataSource;

beforeAll(async () => {
  const env = validateTestEnvironment();
  dataSource = await initializeDataSource(env.TEST_DB_NAME);
  await dataSource.runMigrations();
});

beforeEach(async () => {
  await dataSource.query(
    'TRUNCATE TABLE "notifications", "request_history", "vacation_requests", "users" CASCADE',
  );
});

afterAll(async () => {
  if (dataSource?.isInitialized) {
    await dataSource.destroy();
  }
});

async function createUser(email: string): Promise<{ id: string }> {
  const rows = await dataSource.query<Array<{ id: string }>>(
    `INSERT INTO "users" ("name", "email", "password_hash", "role")
     VALUES ($1, $2, $3, 'REQUESTER')
     RETURNING "id"`,
    [email, email, "$2b$demo-placeholder"],
  );
  const row = rows[0];
  if (!row) {
    throw new Error("PostgreSQL did not return the inserted user id");
  }
  return row;
}

async function insertRequest(
  userId: string,
  startDate: string,
  endDate: string,
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED",
): Promise<void> {
  await dataSource.query(
    `INSERT INTO "vacation_requests"
     ("user_id", "start_date", "end_date", "status")
     VALUES ($1, $2, $3, $4)`,
    [userId, startDate, endDate, status],
  );
}

async function expectConstraint(
  operation: () => Promise<void>,
  code: string,
  constraint: string,
): Promise<void> {
  try {
    await operation();
    throw new Error(
      `Expected PostgreSQL constraint ${constraint} to reject the row`,
    );
  } catch (error) {
    expect(error).toBeInstanceOf(QueryFailedError);
    if (!(error instanceof QueryFailedError)) {
      throw error;
    }
    const driverError: unknown = error.driverError;
    if (
      typeof driverError !== "object" ||
      driverError === null ||
      !("code" in driverError) ||
      !("constraint" in driverError)
    ) {
      throw new Error(
        "PostgreSQL did not provide an error code and constraint",
      );
    }
    expect(driverError.code).toBe(code);
    expect(driverError.constraint).toBe(constraint);
  }
}

describe("Phase 1 database behavior", () => {
  it("rejects an end date before the start date", async () => {
    const user = await createUser("end-before-start@example.com");
    await expectConstraint(
      () => insertRequest(user.id, "2027-03-10", "2027-03-09", "PENDING"),
      "23514",
      "vacation_end_date_after_start_date",
    );
  });

  it("rejects a PENDING request sharing one day", async () => {
    const user = await createUser("shared-day@example.com");
    await insertRequest(user.id, "2027-04-10", "2027-04-12", "PENDING");
    await expectConstraint(
      () => insertRequest(user.id, "2027-04-12", "2027-04-15", "APPROVED"),
      "23P01",
      "vacation_requests_no_overlap",
    );
  });

  it("rejects overlapping PENDING and APPROVED requests", async () => {
    const user = await createUser("overlap@example.com");
    await insertRequest(user.id, "2027-04-10", "2027-04-12", "PENDING");
    await expectConstraint(
      () => insertRequest(user.id, "2027-04-11", "2027-04-13", "APPROVED"),
      "23P01",
      "vacation_requests_no_overlap",
    );
  });

  it("accepts adjacent vacation dates", async () => {
    const user = await createUser("adjacent@example.com");
    await insertRequest(user.id, "2027-05-01", "2027-05-02", "PENDING");
    await insertRequest(user.id, "2027-05-03", "2027-05-04", "PENDING");
  });

  it("accepts the same dates for different users", async () => {
    const first = await createUser("first-user@example.com");
    const second = await createUser("second-user@example.com");
    await insertRequest(first.id, "2027-06-01", "2027-06-05", "PENDING");
    await insertRequest(second.id, "2027-06-01", "2027-06-05", "APPROVED");
  });

  it("accepts an overlap with a REJECTED request", async () => {
    const user = await createUser("rejected-overlap@example.com");
    await insertRequest(user.id, "2027-07-01", "2027-07-05", "REJECTED");
    await insertRequest(user.id, "2027-07-03", "2027-07-06", "PENDING");
  });

  it("accepts an overlap with a CANCELLED request", async () => {
    const user = await createUser("cancelled-overlap@example.com");
    await insertRequest(user.id, "2027-08-01", "2027-08-05", "CANCELLED");
    await insertRequest(user.id, "2027-08-03", "2027-08-06", "PENDING");
  });

  it("migrations can be reverted and run again", async () => {
    await dataSource.undoLastMigration();
    await dataSource.runMigrations();
    const migrationRows = await dataSource.query<Array<{ name: string }>>(
      `SELECT "name" FROM "migrations" ORDER BY "id"`,
    );
    expect(migrationRows).toContainEqual({
      name: "InitialSchema1730000000000",
    });
  });
});

describe("demo data", () => {
  const demoEmails = [
    "amit",
    "dana",
    "lior",
    "maya",
    "noa",
    "tamar",
    "yossi",
  ].map((name) => `${name}@example.com`);

  const requests = () =>
    dataSource.getRepository(VacationRequest).find({ order: { id: "ASC" } });

  const todayDate = () => today(validateTestEnvironment().APP_TIMEZONE);

  it("seed is safe to run twice and gives the seven demo users", async () => {
    await seedDatabase();
    const first = await requests();
    await seedDatabase();

    const users = await dataSource.getRepository(User).find();
    expect(users.map((user) => user.email).sort()).toEqual(demoEmails);
    expect(new Set(users.map((user) => user.passwordHash)).size).toBe(7);
    expect(await requests()).toEqual(first);
    expect(first).toHaveLength(10);
  });

  it("puts approved, pending and rejected requests ahead of today", async () => {
    await seedDatabase();
    const rows = await requests();

    expect(new Set(rows.map((row) => row.status))).toEqual(
      new Set(["APPROVED", "PENDING", "REJECTED"]),
    );
    expect(rows.every((row) => row.startDate > todayDate())).toBe(true);
    const day = addDays(todayDate(), 16);
    const away = rows.filter(
      (row) =>
        row.status !== "REJECTED" && row.startDate <= day && day <= row.endDate,
    );
    expect(away.length).toBeGreaterThanOrEqual(4);
  });

  it("writes a history row for every creation and decision", async () => {
    await seedDatabase();
    await seedDatabase();

    const rows = await requests();
    const decided = rows.filter((row) => row.status !== "PENDING").length;
    expect(await dataSource.getRepository(RequestHistory).count()).toBe(
      rows.length + decided,
    );
  });

  it("leaves a user's own request alone and skips the clashing demo", async () => {
    const [dana] = (await seedDatabase()).filter((u) => u.name === "Dana");
    await dataSource.query(
      'TRUNCATE TABLE "request_history", "vacation_requests" CASCADE',
    );
    const own = await dataSource.getRepository(VacationRequest).save({
      userId: dana!.id,
      startDate: addDays(todayDate(), 15),
      endDate: addDays(todayDate(), 15),
      reason: "mine",
      status: "PENDING",
    });

    await seedDatabase();
    const rows = await requests();

    expect(rows.find((row) => row.id === own.id)).toEqual(
      await dataSource.getRepository(VacationRequest).findOneBy({ id: own.id }),
    );
    expect(rows.find((row) => row.id === own.id)?.reason).toBe("mine");
    expect(rows.map((row) => row.id)).not.toContain(demoRequestId(1));
    expect(rows).toHaveLength(10);
  });
});
