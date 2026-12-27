import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it } from "vitest";
import { createMemoryHistory } from "vue-router";
import { createAppRouter } from "@/router";
import { respondWith, userWithRole } from "./server";
import type { Role } from "@/api/types";

async function visit(path: string, role: Role | null) {
  respondWith(() =>
    role
      ? { status: 200, data: { user: userWithRole(role) } }
      : { status: 401 },
  );
  const router = createAppRouter(createMemoryHistory());
  await router.push(path);
  return router.currentRoute.value;
}

beforeEach(() => setActivePinia(createPinia()));

describe("router guard without a login", () => {
  it.each(["/", "/requests", "/review", "/calendar", "/nowhere"])(
    "sends %s to login",
    async (path) => {
      expect((await visit(path, null)).name).toBe("login");
    },
  );

  it("remembers the requested page", async () => {
    const route = await visit("/review?status=PENDING&page=2", null);
    expect(route.query.redirect).toBe("/review?status=PENDING&page=2");
  });

  it("allows the login page", async () => {
    expect((await visit("/login", null)).name).toBe("login");
  });
});

describe("router guard by role", () => {
  it.each([
    ["REQUESTER", "/requests", "my-requests"],
    ["REQUESTER", "/calendar", "calendar"],
    ["REQUESTER", "/review", "my-requests"],
    ["REQUESTER", "/", "my-requests"],
    ["REQUESTER", "/login", "my-requests"],
    ["VALIDATOR", "/review", "review"],
    ["VALIDATOR", "/calendar", "calendar"],
    ["VALIDATOR", "/requests", "review"],
    ["VALIDATOR", "/", "review"],
    ["VALIDATOR", "/login", "review"],
  ] as const)("%s opening %s lands on %s", async (role, path, name) => {
    expect((await visit(path, role)).name).toBe(name);
  });
});
