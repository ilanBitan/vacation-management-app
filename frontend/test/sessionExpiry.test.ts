import { createPinia, setActivePinia } from "pinia";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createMemoryHistory, type Router } from "vue-router";
import { api } from "@/api/client";
import { createAppRouter } from "@/router";
import { redirectWhenSessionExpires } from "@/router/sessionExpiry";
import { useAuthStore } from "@/stores/auth";
import { respondWith, userWithRole } from "./server";

let router: Router;
let expired: boolean;
let loginRedirects: number;

beforeAll(() => {
  redirectWhenSessionExpires(api, {
    replace: (to: Parameters<Router["replace"]>[0]) => router.replace(to),
    get currentRoute() {
      return router.currentRoute;
    },
  } as Router);
});

beforeEach(async () => {
  setActivePinia(createPinia());
  expired = false;
  loginRedirects = 0;
  respondWith((url) => {
    if (url === "/auth/me") {
      return expired
        ? { status: 401 }
        : { status: 200, data: { user: userWithRole("REQUESTER") } };
    }
    return { status: url === "/forbidden" ? 403 : 401 };
  });
  router = createAppRouter(createMemoryHistory());
  router.afterEach((to) => {
    loginRedirects += to.name === "login" ? 1 : 0;
  });
  await router.push("/calendar");
});

describe("an expired session", () => {
  it("clears the user and goes to login once for parallel failures", async () => {
    expired = true;

    const results = await Promise.allSettled([
      api.get("/requests/mine"),
      api.get("/users"),
    ]);

    expect(results.map((result) => result.status)).toEqual([
      "rejected",
      "rejected",
    ]);
    expect(useAuthStore().user).toBeNull();
    expect(router.currentRoute.value.name).toBe("login");
    expect(router.currentRoute.value.query.redirect).toBe("/calendar");
    expect(loginRedirects).toBe(1);
  });

  it("keeps the user on another error", async () => {
    await expect(api.get("/forbidden")).rejects.toThrow();

    expect(useAuthStore().user).not.toBeNull();
    expect(router.currentRoute.value.name).toBe("calendar");
  });

  it("does not redirect when nobody is logged in", async () => {
    useAuthStore().clear();

    await expect(api.post("/auth/login")).rejects.toThrow();

    expect(router.currentRoute.value.name).toBe("calendar");
    expect(loginRedirects).toBe(0);
  });
});
