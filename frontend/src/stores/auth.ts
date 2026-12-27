import { isAxiosError } from "axios";
import { defineStore } from "pinia";
import { ref } from "vue";
import * as authApi from "@/api/auth";
import type { User } from "@/api/types";

export const useAuthStore = defineStore("auth", () => {
  const user = ref<User | null>(null);
  let restored = false;

  // Asks the server who is logged in, once per page load.
  async function restore(): Promise<void> {
    if (restored) {
      return;
    }
    try {
      user.value = await authApi.fetchCurrentUser();
      restored = true;
    } catch (error) {
      // Only a 401 is an answer. After other failures, ask again next time.
      restored = isAxiosError(error) && error.response?.status === 401;
    }
  }

  async function login(email: string, password: string): Promise<User> {
    user.value = await authApi.login(email, password);
    restored = true;
    return user.value;
  }

  async function logout(): Promise<void> {
    await authApi.logout();
    clear();
  }

  function clear(): void {
    user.value = null;
  }

  return { user, restore, login, logout, clear };
});
