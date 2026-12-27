import { Response } from "commoneventframework";
import type { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import { AppError } from "../errors/AppError.js";
import { login as loginUser } from "../services/authService.js";
import type { User } from "../entities/User.js";
import { authCookie, clearedAuthCookie } from "../auth/cookies.js";
import { createAuthToken } from "../auth/jwt.js";

export type LoginInput = {
  email: string;
  password: string;
};

export type PublicUser = {
  id: string;
  name: string;
  email: string;
  role: User["role"];
  annualAllowance: number;
};

function invalidLoginInput(): Response {
  return new Response(400, {
    error: {
      code: "INVALID_INPUT",
      message: "Email and password are required",
    },
  });
}

export function parseLoginInput(event: CommonEvent): LoginInput | Response {
  if (typeof event.body !== "string") {
    return invalidLoginInput();
  }

  let body: unknown;
  try {
    body = JSON.parse(event.body);
  } catch {
    return invalidLoginInput();
  }

  if (
    typeof body !== "object" ||
    body === null ||
    Array.isArray(body) ||
    !("email" in body) ||
    !("password" in body) ||
    typeof body.email !== "string" ||
    typeof body.password !== "string" ||
    !body.email.trim() ||
    !body.password
  ) {
    return invalidLoginInput();
  }

  return {
    email: body.email.trim().toLowerCase(),
    password: body.password,
  };
}

function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    annualAllowance: user.annualAllowance,
  };
}

export async function login(
  input: unknown,
  _event: CommonEvent,
): Promise<Response> {
  if (
    typeof input !== "object" ||
    input === null ||
    !("email" in input) ||
    !("password" in input) ||
    typeof input.email !== "string" ||
    typeof input.password !== "string"
  ) {
    throw new AppError(400, "INVALID_INPUT", "Email and password are required");
  }

  const user = await loginUser(input.email, input.password);
  const token = createAuthToken(user.id);
  return new Response(
    200,
    { user: toPublicUser(user) },
    { "Set-Cookie": authCookie(token) },
  );
}

export function logout(): Response {
  return new Response(
    200,
    { message: "Logged out" },
    { "Set-Cookie": clearedAuthCookie() },
  );
}

export function me(
  _input: unknown,
  _event: CommonEvent,
  user?: User,
): Response {
  if (!user) {
    throw new AppError(401, "UNAUTHORIZED", "Not logged in");
  }
  return new Response(200, { user: toPublicUser(user) });
}
