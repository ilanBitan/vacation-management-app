import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { DataSource, QueryFailedError } from "typeorm";
import { initializeDataSource } from "../src/data-source.js";
import { validateTestEnvironment } from "../src/config/env.js";
import { seedDatabase } from "../src/seeds/seed.js";
import { User } from "../src/entities/User.js";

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

  it("seed is safe to run twice and gives exactly four demo users", async () => {
    await seedDatabase();
    await seedDatabase();

    const repository = dataSource.getRepository(User);
    const users = await repository.find({
      where: [
        { email: "dana@example.com" },
        { email: "yossi@example.com" },
        { email: "maya@example.com" },
        { email: "noa@example.com" },
      ],
    });
    expect(users).toHaveLength(4);
    expect(await repository.count()).toBe(4);
    const passwordHashes = new Set(users.map((user) => user.passwordHash));
    expect(passwordHashes.size).toBe(4);
  });
});
