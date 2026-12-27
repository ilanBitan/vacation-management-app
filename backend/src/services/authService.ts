import { findUserByEmail } from "../repositories/userRepository.js";
import { verifyPassword } from "../auth/password.js";
import { AppError } from "../errors/AppError.js";
import type { User } from "../entities/User.js";

export async function login(email: string, password: string): Promise<User> {
  const user = await findUserByEmail(email);
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }
  return user;
}
