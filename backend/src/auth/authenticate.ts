import type { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import { findUserById } from "../repositories/userRepository.js";
import { AppError } from "../errors/AppError.js";
import { AUTH_COOKIE_NAME, readCookie } from "./cookies.js";
import { verifyAuthToken } from "./jwt.js";
import type { User } from "../entities/User.js";

export async function authenticateRequest(event: CommonEvent): Promise<User> {
  const token = readCookie(event, AUTH_COOKIE_NAME);
  if (!token) {
    throw new AppError(401, "UNAUTHORIZED", "Not logged in");
  }

  const userId = verifyAuthToken(token);
  const user = await findUserById(userId);
  if (!user) {
    throw new AppError(401, "UNAUTHORIZED", "Not logged in");
  }
  return user;
}
