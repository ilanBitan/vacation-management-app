import "dotenv/config";

// In the order of Date.getUTCDay(), so the position is the day number.
const DAY_NAMES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

function readWeekendDays(): number[] {
  const value = process.env.WEEKEND_DAYS?.trim() || "FRI,SAT";
  return value.split(",").map((name) => {
    const day = DAY_NAMES.indexOf(name.trim().toUpperCase());
    if (day < 0) {
      throw new Error("WEEKEND_DAYS must be a list such as FRI,SAT");
    }
    return day;
  });
}

const requiredVariables = [
  "DB_HOST",
  "DB_PORT",
  "DB_USER",
  "DB_PASSWORD",
  "DB_NAME",
  "APP_TIMEZONE",
  "JWT_SECRET",
  "JWT_EXPIRES_IN_SECONDS",
] as const;

export type Environment = {
  DB_HOST: string;
  DB_PORT: number;
  DB_USER: string;
  DB_PASSWORD: string;
  DB_NAME: string;
  APP_TIMEZONE: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN_SECONDS: number;
  COOKIE_SECURE: boolean;
  TEAM_MAX_AWAY: number;
  WEEKEND_DAYS: number[];
};

export function validateStartupEnvironment(): Environment {
  const readRequired = (name: (typeof requiredVariables)[number]): string => {
    const value = process.env[name]?.trim();
    if (!value) {
      throw new Error(`Missing required environment variable: ${name}`);
    }
    return value;
  };

  for (const name of requiredVariables) {
    readRequired(name);
  }

  const dbPort = readRequired("DB_PORT");
  const port = Number(dbPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("DB_PORT must be a valid TCP port");
  }

  const jwtSecret = readRequired("JWT_SECRET");
  if (jwtSecret.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters long");
  }

  const expiresInSeconds = Number(readRequired("JWT_EXPIRES_IN_SECONDS"));
  if (!Number.isInteger(expiresInSeconds) || expiresInSeconds < 1) {
    throw new Error("JWT_EXPIRES_IN_SECONDS must be a positive integer");
  }

  const secureValue = process.env.COOKIE_SECURE?.trim().toLowerCase();
  if (secureValue && secureValue !== "true" && secureValue !== "false") {
    throw new Error("COOKIE_SECURE must be true or false");
  }

  const teamMaxAway = Number(process.env.TEAM_MAX_AWAY?.trim() || 2);
  if (!Number.isInteger(teamMaxAway) || teamMaxAway < 1) {
    throw new Error("TEAM_MAX_AWAY must be a positive integer");
  }

  return {
    DB_HOST: readRequired("DB_HOST"),
    DB_PORT: port,
    DB_USER: readRequired("DB_USER"),
    DB_PASSWORD: readRequired("DB_PASSWORD"),
    DB_NAME: readRequired("DB_NAME"),
    APP_TIMEZONE: readRequired("APP_TIMEZONE"),
    JWT_SECRET: jwtSecret,
    JWT_EXPIRES_IN_SECONDS: expiresInSeconds,
    COOKIE_SECURE: secureValue !== "false",
    TEAM_MAX_AWAY: teamMaxAway,
    WEEKEND_DAYS: readWeekendDays(),
  };
}

export function validateTestEnvironment(): Environment & {
  TEST_DB_NAME: string;
} {
  const startup = validateStartupEnvironment();
  const testDatabaseName = process.env.TEST_DB_NAME?.trim();
  if (!testDatabaseName) {
    throw new Error("Missing required environment variable: TEST_DB_NAME");
  }
  return { ...startup, TEST_DB_NAME: testDatabaseName };
}

export function assertTestDatabaseName(databaseName: string): void {
  if (!databaseName.endsWith("_test")) {
    throw new Error(
      "Refusing to run database tests: database name must end with _test",
    );
  }
}
