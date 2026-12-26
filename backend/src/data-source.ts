import "reflect-metadata";
import { DataSource } from "typeorm";
import { validateStartupEnvironment } from "./config/env.js";
import { User } from "./entities/User.js";
import { VacationRequest } from "./entities/VacationRequest.js";
import { RequestHistory } from "./entities/RequestHistory.js";
import { Notification } from "./entities/Notification.js";
import { InitialSchema1730000000000 } from "./migrations/1730000000000-InitialSchema.js";

let dataSource: DataSource | undefined;

export function createDataSource(databaseName?: string): DataSource {
  const env = validateStartupEnvironment();
  return new DataSource({
    type: "postgres",
    host: env.DB_HOST,
    port: env.DB_PORT,
    username: env.DB_USER,
    password: env.DB_PASSWORD,
    database: databaseName ?? env.DB_NAME,
    entities: [User, VacationRequest, RequestHistory, Notification],
    migrations: [InitialSchema1730000000000],
    synchronize: false,
    migrationsRun: false,
  });
}

export function getDataSource(): DataSource {
  if (!dataSource) {
    dataSource = createDataSource();
  }
  if (!dataSource.isInitialized) {
    throw new Error("TypeORM DataSource is not initialized");
  }
  return dataSource;
}

export async function initializeDataSource(
  databaseName?: string,
): Promise<DataSource> {
  if (!dataSource) {
    dataSource = createDataSource(databaseName);
  }
  if (!dataSource.isInitialized) {
    await dataSource.initialize();
  }
  return dataSource;
}
