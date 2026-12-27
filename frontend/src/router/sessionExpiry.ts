import { isAxiosError, type AxiosInstance } from "axios";
import type { Router } from "vue-router";
import { useAuthStore } from "@/stores/auth";

// A 401 while we believe someone is logged in means the session ended.
// With no user there is nothing to do, so a wrong password, the session check
// on page load and several failing calls at once cannot cause a redirect loop.
export function redirectWhenSessionExpires(
  client: AxiosInstance,
  router: Router,
): void {
  client.interceptors.response.use(undefined, async (error: unknown) => {
    const auth = useAuthStore();
    if (isAxiosError(error) && error.response?.status === 401 && auth.user) {
      auth.clear();
      await router.replace({
        name: "login",
        query: { redirect: router.currentRoute.value.fullPath },
      });
    }
    throw error;
  });
}
