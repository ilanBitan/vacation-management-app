import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../src/auth/password.js";

describe("password hashing", () => {
  it("accepts the correct password", async () => {
    const hash = await hashPassword("Demo1234!");
    await expect(verifyPassword("Demo1234!", hash)).resolves.toBe(true);
  });

  it("rejects the wrong password", async () => {
    const hash = await hashPassword("Demo1234!");
    await expect(verifyPassword("wrong-password", hash)).resolves.toBe(false);
  });

  it("uses a different salt for two hashes of the same password", async () => {
    const first = await hashPassword("Demo1234!");
    const second = await hashPassword("Demo1234!");

    expect(first).not.toBe(second);
    await expect(verifyPassword("Demo1234!", first)).resolves.toBe(true);
    await expect(verifyPassword("Demo1234!", second)).resolves.toBe(true);
  });
});
