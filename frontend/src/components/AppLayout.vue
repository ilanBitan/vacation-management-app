<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink, RouterView, useRouter } from "vue-router";
import { errorMessage } from "@/api/errors";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/stores/auth";
import ErrorMessage from "./ErrorMessage.vue";
import NotificationBell from "./NotificationBell.vue";

const auth = useAuthStore();
const router = useRouter();
const loggingOut = ref(false);
const error = ref("");

const links = computed(() => [
  auth.user?.role === "VALIDATOR"
    ? { name: "review", label: "Review" }
    : { name: "my-requests", label: "My requests" },
  { name: "calendar", label: "Calendar" },
]);

async function logout() {
  loggingOut.value = true;
  error.value = "";
  try {
    await auth.logout();
    await router.push({ name: "login" });
  } catch (cause) {
    error.value = errorMessage(cause);
  } finally {
    loggingOut.value = false;
  }
}
</script>

<template>
  <header class="border-b">
    <div
      class="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 p-4"
    >
      <nav aria-label="Main" class="flex gap-4">
        <RouterLink
          v-for="link in links"
          :key="link.name"
          :to="{ name: link.name }"
          class="text-muted-foreground py-1"
          active-class="!text-foreground font-semibold underline underline-offset-4"
        >
          {{ link.label }}
        </RouterLink>
      </nav>
      <div v-if="auth.user" class="flex items-center gap-3 text-sm">
        <span>
          {{ auth.user.name }}
          <span class="text-muted-foreground">
            ({{ auth.user.role === "VALIDATOR" ? "Validator" : "Requester" }})
          </span>
        </span>
        <NotificationBell />
        <Button variant="outline" :disabled="loggingOut" @click="logout">
          Log out
        </Button>
      </div>
    </div>
    <ErrorMessage :message="error" class="mx-auto max-w-5xl px-4 pb-2" />
  </header>
  <main class="mx-auto max-w-5xl p-4">
    <RouterView />
  </main>
</template>
