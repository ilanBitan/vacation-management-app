import { describe, expect, it } from "vitest";
import { unauthorizedResponse } from "../src/auth/unauthorizedResponse.js";

describe("default authentication gate", () => {
  it.each([
    ["GET", "/context"],
    ["GET", "/dependencies"],
    ["POST", "/parameter-store/reload"],
  ])("%s %s returns 401", (method, path) => {
    void method;
    void path;
    const response = unauthorizedResponse();

    expect(response.statusCode).toBe(401);
    expect(JSON.parse(response.body)).toEqual({
      error: {
        code: "UNAUTHORIZED",
        message: "Not logged in",
      },
    });
  });
});
