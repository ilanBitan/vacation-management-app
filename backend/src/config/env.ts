import "dotenv/config";

const requiredVariables = [
  "DB_HOST",
  "DB_PORT",
  "DB_USER",
  "DB_PASSWORD",
  "DB_NAME",
  "TEST_DB_NAME",
  "APP_TIMEZONE",
] as const;

export type Environment = {
  DB_HOST: string;
  DB_PORT: number;
  DB_USER: string;
  DB_PASSWORD: string;
  DB_NAME: string;
  TEST_DB_NAME: string;
  APP_TIMEZONE: string;
};

export function validateStartupEnvironment(): Environment {
  for (const name of requiredVariables) {
    const value = process.env[name]?.trim();
    if (!value) {
      throw new Error(`Missing required environment variable: ${name}`);
    }
  }

  const readRequired = (name: (typeof requiredVariables)[number]): string => {
    const value = process.env[name]?.trim();
    if (!value) {
      throw new Error(`Missing required environment variable: ${name}`);
    }
    return value;
  };

  const dbPort = readRequired("DB_PORT");
  const port = Number(dbPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("DB_PORT must be a valid TCP port");
  }

  return {
    DB_HOST: readRequired("DB_HOST"),
    DB_PORT: port,
    DB_USER: readRequired("DB_USER"),
    DB_PASSWORD: readRequired("DB_PASSWORD"),
    DB_NAME: readRequired("DB_NAME"),
    TEST_DB_NAME: readRequired("TEST_DB_NAME"),
    APP_TIMEZONE: readRequired("APP_TIMEZONE"),
  };
}

export function assertTestDatabaseName(databaseName: string): void {
  if (!databaseName.endsWith("_test")) {
    throw new Error(
      "Refusing to run database tests: database name must end with _test",
    );
  }
}
