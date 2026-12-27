import type { RouteLocationNormalized, RouteLocationRaw } from "vue-router";
import type { Role } from "@/api/types";
import { useAuthStore } from "@/stores/auth";
import { homeFor } from "./paths";

declare module "vue-router" {
  interface RouteMeta {
    public?: boolean;
    role?: Role;
  }
}

// This only decides what to show. The server checks every request itself.
export async function authGuard(
  to: RouteLocationNormalized,
): Promise<RouteLocationRaw | true> {
  const auth = useAuthStore();
  await auth.restore();

  if (to.meta.public) {
    return auth.user ? homeFor(auth.user.role) : true;
  }
  if (!auth.user) {
    return { name: "login", query: { redirect: to.fullPath } };
  }
  const wrongRole = to.meta.role && to.meta.role !== auth.user.role;
  if (wrongRole || to.name === "home") {
    return homeFor(auth.user.role);
  }
  return true;
}
