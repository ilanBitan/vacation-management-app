import { describe, expect, it } from "vitest";
import { User } from "../src/entities/User.js";
import { requireRole } from "../src/auth/requireRole.js";
import { AppError } from "../src/errors/AppError.js";

describe("requireRole", () => {
  it("allows a user with the required role", () => {
    const validator = Object.assign(new User(), { role: "VALIDATOR" });
    expect(() => requireRole(validator, "VALIDATOR")).not.toThrow();
  });

  it("throws a 403 FORBIDDEN error for a different role", () => {
    const requester = Object.assign(new User(), { role: "REQUESTER" });

    try {
      requireRole(requester, "VALIDATOR");
      throw new Error("Expected requireRole to reject the requester");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      if (!(error instanceof AppError)) {
        throw error;
      }
      expect(error.status).toBe(403);
      expect(error.code).toBe("FORBIDDEN");
    }
  });
});
