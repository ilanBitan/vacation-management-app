import { assertTestDatabaseName } from "../src/config/env.js";

const testDatabaseName = process.env.TEST_DB_NAME?.trim();
if (testDatabaseName) {
  assertTestDatabaseName(testDatabaseName);
}
