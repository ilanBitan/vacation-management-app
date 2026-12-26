import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DataSource, QueryFailedError } from "typeorm";
import { createDataSource, initializeDataSource } from "../src/data-source.js";
import { assertTestDatabaseName } from "../src/config/env.js";
import { seedDatabase } from "../src/seeds/seed.js";
import { User } from "../src/entities/User.js";

const testDatabaseName = process.env.TEST_DB_NAME?.trim();
const databaseTestsEnabled = Boolean(testDatabaseName);

describe.skipIf(!databaseTestsEnabled)("Phase 1 database behavior", () => {
  let dataSource: DataSource;

  beforeAll(async () => {
    const name = process.env.TEST_DB_NAME;
    if (!name) {
      throw new Error("TEST_DB_NAME is required for database tests");
    }
    assertTestDatabaseName(name);
    dataSource = await initializeDataSource(name);
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await dataSource.destroy();
    }
  });

  async function createUser(email: string): Promise<{ id: string }> {
    const [row] = await dataSource.query(
      `INSERT INTO "users" ("name", "email", "password_hash", "role")
       VALUES ($1, $2, $3, 'REQUESTER')
       RETURNING "id"`,
      [email, email, "$2b$demo-placeholder"],
    );
    return row as { id: string };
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

  it("rejects an end date before the start date", async () => {
    const user = await createUser("end-before-start@example.com");

    await expect(
      insertRequest(user.id, "2027-03-10", "2027-03-09", "PENDING"),
    ).rejects.toBeInstanceOf(QueryFailedError);
  });

  it("rejects a shared day and overlapping PENDING or APPROVED requests", async () => {
    const user = await createUser("overlap@example.com");
    await insertRequest(user.id, "2027-04-10", "2027-04-12", "PENDING");

    await expect(
      insertRequest(user.id, "2027-04-12", "2027-04-15", "APPROVED"),
    ).rejects.toBeInstanceOf(QueryFailedError);

    await expect(
      insertRequest(user.id, "2027-04-09", "2027-04-10", "PENDING"),
    ).rejects.toBeInstanceOf(QueryFailedError);
  });

  it("accepts adjacent dates, different users, and inactive overlaps", async () => {
    const first = await createUser("adjacent@example.com");
    const second = await createUser("different-user@example.com");

    await insertRequest(first.id, "2027-05-01", "2027-05-02", "PENDING");
    await insertRequest(first.id, "2027-05-03", "2027-05-04", "PENDING");
    await insertRequest(second.id, "2027-05-01", "2027-05-04", "PENDING");
    await insertRequest(first.id, "2027-05-10", "2027-05-12", "REJECTED");
    await insertRequest(first.id, "2027-05-11", "2027-05-13", "APPROVED");
    await insertRequest(first.id, "2027-05-20", "2027-05-22", "CANCELLED");
    await insertRequest(first.id, "2027-05-21", "2027-05-23", "PENDING");

    const [{ count }] = await dataSource.query(
      `SELECT count(*)::int AS count FROM "vacation_requests"`,
    );
    expect(count).toBeGreaterThanOrEqual(7);
  });

  it("migrations can be reverted and run again", async () => {
    await dataSource.undoLastMigration();
    await dataSource.runMigrations();

    const migrationRows = await dataSource.query(
      `SELECT "name" FROM "migrations" ORDER BY "id"`,
    );
    expect(migrationRows).toContainEqual({
      name: "InitialSchema1730000000000",
    });
  });

  it("seed is safe to run twice and gives exactly four demo users", async () => {
    await dataSource.query(
      'TRUNCATE TABLE "notifications", "request_history", "vacation_requests", "users" CASCADE',
    );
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

    const allUsers = await repository.count();
    expect(allUsers).toBe(4);
  });
});
