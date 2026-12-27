import jwt, { type JwtPayload } from "jsonwebtoken";
import { validateStartupEnvironment } from "../config/env.js";
import { AppError } from "../errors/AppError.js";

export function createAuthToken(userId: string): string {
  const { JWT_SECRET, JWT_EXPIRES_IN_SECONDS } = validateStartupEnvironment();
  return jwt.sign({ sub: userId }, JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: JWT_EXPIRES_IN_SECONDS,
  });
}

export function verifyAuthToken(token: string): string {
  const { JWT_SECRET } = validateStartupEnvironment();
  let payload: string | JwtPayload;
  try {
    payload = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    throw new AppError(401, "UNAUTHORIZED", "Not logged in");
  }

  if (typeof payload === "string" || typeof payload.sub !== "string") {
    throw new AppError(401, "UNAUTHORIZED", "Not logged in");
  }
  return payload.sub;
}
