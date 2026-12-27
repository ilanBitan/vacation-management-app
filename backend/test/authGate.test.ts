import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import type { APIGatewayProxyStructuredResultV2 } from "commoneventframework";
import jwt from "jsonwebtoken";
import { DataSource } from "typeorm";
import { handler } from "../src/index.js";
import { initializeDataSource } from "../src/data-source.js";
import { validateTestEnvironment } from "../src/config/env.js";
import { hashPassword } from "../src/auth/password.js";
import { createAuthToken } from "../src/auth/jwt.js";
import { AUTH_COOKIE_NAME } from "../src/auth/cookies.js";
import { User } from "../src/entities/User.js";

const requesterEmail = "login-test@example.com";
const requesterPassword = "CorrectPassword123!";
let dataSource: DataSource;
let requester: User;

type RequestOptions = {
  body?: string | null;
  cookie?: string;
  cookies?: CommonEvent["cookies"];
  headers?: CommonEvent["headers"];
};

function makeEvent(
  path: string,
  method: string,
  options: RequestOptions = {},
): CommonEvent {
  return {
    path,
    method,
    body: options.body ?? null,
    pathParameters: undefined,
    queryStringParameters: {},
    headers: {
      ...(method === "POST" || method === "PUT" || method === "DELETE"
        ? { "X-Requested-With": "XMLHttpRequest" }
        : {}),
      ...(options.cookie ? { cookie: options.cookie } : {}),
      ...options.headers,
    },
    cookies: options.cookies ?? {},
    version: "commonEvent",
  };
}

async function send(
  path: string,
  method: string,
  options: RequestOptions = {},
): Promise<APIGatewayProxyStructuredResultV2> {
  return handler(makeEvent(path, method, options));
}

function cookieHeader(response: APIGatewayProxyStructuredResultV2): string {
  const cookie = response.headers?.["Set-Cookie"];
  if (typeof cookie !== "string") {
    throw new Error("Response did not include Set-Cookie");
  }
  return cookie;
}

function cookieValue(cookie: string): string {
  const pair = cookie.split(";", 1)[0];
  const separator = pair?.indexOf("=") ?? -1;
  if (separator < 0 || !pair) {
    throw new Error("Set-Cookie did not contain a cookie value");
  }
  return pair.slice(separator + 1);
}

function cookieAttributes(cookie: string): string[] {
  return cookie
    .split(";")
    .slice(1)
    .map((attribute) => attribute.trim());
}

function expectCookieAttribute(
  cookie: string,
  attribute: string,
  expected = true,
): void {
  expect(
    cookieAttributes(cookie).includes(attribute),
    `Cookie attribute ${attribute} should be ${expected ? "present" : "absent"}`,
  ).toBe(expected);
}

function userCookie(token: string): string {
  return `${AUTH_COOKIE_NAME}=${token}`;
}

function expectError(
  response: APIGatewayProxyStructuredResultV2,
  statusCode: number,
  code: string,
  message: string,
): void {
  expect(response.statusCode).toBe(statusCode);
  expect(response.body).toBe(JSON.stringify({ error: { code, message } }));
}

beforeAll(async () => {
  const env = validateTestEnvironment();
  dataSource = await initializeDataSource(env.TEST_DB_NAME);
  await dataSource.runMigrations();
});

beforeEach(async () => {
  process.env.COOKIE_SECURE = "true";
  await dataSource.query(
    'TRUNCATE TABLE "notifications", "request_history", "vacation_requests", "users" CASCADE',
  );
  requester = await dataSource.getRepository(User).save({
    name: "Login Test",
    email: requesterEmail,
    passwordHash: await hashPassword(requesterPassword),
    role: "REQUESTER",
    annualAllowance: 20,
  });
});

afterAll(async () => {
  if (dataSource?.isInitialized) {
    await dataSource.destroy();
  }
});

describe("authentication CEF routes", () => {
  it("logs in with normalized email and sends a secure HttpOnly cookie, never a token body", async () => {
    const response = await send("/auth/login", "POST", {
      body: JSON.stringify({
        email: `  ${requesterEmail.toUpperCase()} `,
        password: requesterPassword,
      }),
    });

    expect(response.statusCode).toBe(200);
    const expectedBody = JSON.stringify({
      user: {
        id: requester.id,
        name: requester.name,
        email: requesterEmail,
        role: "REQUESTER",
        annualAllowance: 20,
      },
    });
    expect(
      response.body === expectedBody,
      "Login returns only the public user",
    ).toBe(true);
    const cookie = cookieHeader(response);
    const cookiePair = cookie.split(";", 1)[0] ?? "";
    expect(cookiePair.startsWith(`${AUTH_COOKIE_NAME}=`)).toBe(true);
    expectCookieAttribute(cookie, "HttpOnly");
    expectCookieAttribute(cookie, "Secure");
    expectCookieAttribute(cookie, "SameSite=Strict");
    expectCookieAttribute(cookie, "Path=/");
    expect(
      cookieAttributes(cookie).some((attribute) =>
        attribute.startsWith("Max-Age="),
      ),
    ).toBe(true);
    expect(response.body?.includes(cookieValue(cookie))).toBe(false);
    expect(response.body?.includes("passwordHash")).toBe(false);
  });

  it("omits Secure only when COOKIE_SECURE is false", async () => {
    process.env.COOKIE_SECURE = "false";
    const response = await send("/auth/login", "POST", {
      body: JSON.stringify({
        email: requesterEmail,
        password: requesterPassword,
      }),
    });

    const cookie = cookieHeader(response);
    expectCookieAttribute(cookie, "HttpOnly");
    expectCookieAttribute(cookie, "Secure", false);
    expectCookieAttribute(cookie, "SameSite=Strict");
    expectCookieAttribute(cookie, "Path=/");
  });

  it("returns the same 401 INVALID_CREDENTIALS for a wrong password and unknown email", async () => {
    const wrongPassword = await send("/auth/login", "POST", {
      body: JSON.stringify({
        email: requesterEmail,
        password: "WrongPassword123!",
      }),
    });
    const unknownEmail = await send("/auth/login", "POST", {
      body: JSON.stringify({
        email: "missing@example.com",
        password: "WrongPassword123!",
      }),
    });

    expectError(
      wrongPassword,
      401,
      "INVALID_CREDENTIALS",
      "Invalid email or password",
    );
    expect(unknownEmail.statusCode).toBe(wrongPassword.statusCode);
    expect(unknownEmail.body).toBe(wrongPassword.body);
  });

  it.each([
    ["not-json", "invalid JSON"],
    ['{"email":"member@example.com"}', "missing password"],
  ])("returns 400 for %s (%s)", async (body) => {
    const response = await send("/auth/login", "POST", { body });
    expectError(
      response,
      400,
      "INVALID_INPUT",
      "Email and password are required",
    );
  });

  it("rejects a state-changing request without the CSRF header", async () => {
    const response = await send("/auth/login", "POST", {
      body: JSON.stringify({
        email: requesterEmail,
        password: requesterPassword,
      }),
      headers: { "X-Requested-With": undefined },
    });
    expectError(
      response,
      403,
      "CSRF_REQUIRED",
      "X-Requested-With header is required",
    );
  });

  it("returns the current user through /auth/me using the header-cookie fallback", async () => {
    const token = createAuthToken(requester.id);
    const response = await send("/auth/me", "GET", {
      cookie: userCookie(token),
    });

    expect(response.statusCode).toBe(200);
    expect(response.body).toBe(
      JSON.stringify({
        user: {
          id: requester.id,
          name: requester.name,
          email: requesterEmail,
          role: "REQUESTER",
          annualAllowance: 20,
        },
      }),
    );
  });

  it("reads a populated event.cookies object", async () => {
    const token = createAuthToken(requester.id);
    const response = await send("/auth/me", "GET", {
      cookies: { [AUTH_COOKIE_NAME]: token },
    });

    expect(response.statusCode).toBe(200);
  });

  it("rejects /auth/me without a cookie", async () => {
    const response = await send("/auth/me", "GET");
    expectError(response, 401, "UNAUTHORIZED", "Not logged in");
  });

  it("rejects a changed token signature", async () => {
    const token = createAuthToken(requester.id);
    const changedToken = `${token.slice(0, -1)}${token.endsWith("a") ? "b" : "a"}`;
    const response = await send("/auth/me", "GET", {
      cookie: userCookie(changedToken),
    });
    expectError(response, 401, "UNAUTHORIZED", "Not logged in");
  });

  it("rejects an expired token", async () => {
    const { JWT_SECRET } = validateTestEnvironment();
    const token = jwt.sign(
      { sub: requester.id, exp: Math.floor(Date.now() / 1000) - 10 },
      JWT_SECRET,
      { algorithm: "HS256" },
    );
    const response = await send("/auth/me", "GET", {
      cookie: userCookie(token),
    });
    expectError(response, 401, "UNAUTHORIZED", "Not logged in");
  });

  it("rejects a valid token when its user has been deleted", async () => {
    const token = createAuthToken(requester.id);
    await dataSource.getRepository(User).delete(requester.id);

    const response = await send("/auth/me", "GET", {
      cookie: userCookie(token),
    });
    expectError(response, 401, "UNAUTHORIZED", "Not logged in");
  });

  it("loads the current user role from the database on every request", async () => {
    const token = createAuthToken(requester.id);
    await dataSource.getRepository(User).update(requester.id, {
      role: "VALIDATOR",
    });

    const response = await send("/auth/me", "GET", {
      cookie: userCookie(token),
    });
    expect(response.statusCode).toBe(200);
    expect(response.body).toContain('"role":"VALIDATOR"');
  });

  it("logs out by clearing the cookie", async () => {
    const response = await send("/auth/logout", "POST");
    expect(response.statusCode).toBe(200);
    expect(response.body).toBe(JSON.stringify({ message: "Logged out" }));
    const cookie = cookieHeader(response);
    const cookiePair = cookie.split(";", 1)[0] ?? "";
    expect(cookiePair.startsWith(`${AUTH_COOKIE_NAME}=`)).toBe(true);
    expectCookieAttribute(cookie, "HttpOnly");
    expectCookieAttribute(cookie, "Secure");
    expectCookieAttribute(cookie, "SameSite=Strict");
    expectCookieAttribute(cookie, "Path=/");
    expectCookieAttribute(cookie, "Max-Age=0");
    expectCookieAttribute(cookie, "Expires=Thu, 01 Jan 1970 00:00:00 GMT");
  });

  it("returns 404 for an unknown route after authentication", async () => {
    const token = createAuthToken(requester.id);
    const response = await send("/missing", "GET", {
      cookie: userCookie(token),
    });
    expectError(response, 404, "NOT_FOUND", "Route not found");
  });

  it.each(["/doc", "/doc/spec"])(
    "allows logged-in users to open %s",
    async (path) => {
      const token = createAuthToken(requester.id);
      const response = await send(path, "GET", {
        cookie: userCookie(token),
      });
      expect(response.statusCode).toBe(200);
    },
  );

  it.each([
    ["GET", "/context"],
    ["GET", "/dependencies"],
    ["GET", "/info"],
    ["POST", "/parameter-store/flush"],
    ["POST", "/parameter-store/reload"],
  ])("returns 404 for logged-in built-in route %s %s", async (method, path) => {
    const token = createAuthToken(requester.id);
    const response = await send(path, method, {
      cookie: userCookie(token),
    });
    expectError(response, 404, "NOT_FOUND", "Route not found");
  });

  it.each([
    ["GET", "/doc"],
    ["GET", "/doc/spec"],
    ["GET", "/context"],
    ["GET", "/dependencies"],
    ["GET", "/info"],
    ["POST", "/parameter-store/flush"],
    ["POST", "/parameter-store/reload"],
  ])(
    "returns 401 for unauthenticated built-in route %s %s",
    async (method, path) => {
      const response = await send(path, method);
      expectError(response, 401, "UNAUTHORIZED", "Not logged in");
    },
  );
});
