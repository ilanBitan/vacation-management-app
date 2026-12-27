import { AppError } from "../errors/AppError.js";
import type { User } from "../entities/User.js";
import type { UserRole } from "../entities/User.js";

export function requireRole(user: User, role: UserRole): void {
  if (user.role !== role) {
    throw new AppError(403, "FORBIDDEN", "You do not have permission");
  }
}
