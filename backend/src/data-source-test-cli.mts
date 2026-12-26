import "reflect-metadata";
import { validateTestEnvironment } from "./config/env.js";
import { createDataSource } from "./data-source.js";

const env = validateTestEnvironment();
export default createDataSource(env.TEST_DB_NAME);
