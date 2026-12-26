import { beforeAll, describe, expect, it } from "vitest";
import type { Context } from "commoneventframework";
import type { LambdaEvent } from "commoneventframework";

beforeAll(() => {
  process.env.DB_HOST ??= "localhost";
  process.env.DB_PORT ??= "5432";
  process.env.DB_USER ??= "test-user";
  process.env.DB_PASSWORD ??= "test-password";
  process.env.DB_NAME ??= "vacation_app";
  process.env.TEST_DB_NAME ??= "vacation_app_test";
  process.env.APP_TIMEZONE ??= "UTC";
});

describe("default authentication gate", () => {
  it.each([
    ["GET", "/context"],
    ["GET", "/dependencies"],
    ["POST", "/parameter-store/reload"],
  ])("%s %s returns 401", async (method, path) => {
    const { handler } = await import("../src/index.js");
    const event = {
      path,
      method,
      body: null,
      pathParameters: undefined,
      queryStringParameters: undefined,
      headers: {},
      version: "commonEvent",
    } satisfies LambdaEvent;
    const context = {} as Context;

    const response = await handler(event, context);

    expect(response.statusCode).toBe(401);
    expect(JSON.parse(response.body)).toEqual({
      error: {
        code: "UNAUTHORIZED",
        message: "Not logged in",
      },
    });
  });
});
