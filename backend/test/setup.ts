import "dotenv/config";
import { assertTestDatabaseName } from "../src/config/env.js";

const testDatabaseName = process.env.TEST_DB_NAME?.trim();
if (!testDatabaseName) {
  throw new Error("Missing required environment variable: TEST_DB_NAME");
}

assertTestDatabaseName(testDatabaseName);
process.env.DB_NAME = testDatabaseName;
