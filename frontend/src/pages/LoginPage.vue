<script setup lang="ts">
import { ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { errorMessage } from "@/api/errors";
import ErrorMessage from "@/components/ErrorMessage.vue";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { homeFor, safeRedirect } from "@/router/paths";
import { useAuthStore } from "@/stores/auth";

// Public demo users created by the backend seed. Not real accounts.
const DEMO_PASSWORD = "Demo1234!";
const demoAccounts = [
  { email: "dana@example.com", role: "Requester" },
  { email: "yossi@example.com", role: "Requester" },
  { email: "maya@example.com", role: "Requester" },
  { email: "noa@example.com", role: "Validator" },
];

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const email = ref("");
const password = ref("");
const error = ref("");
const saving = ref(false);

function fill(demoEmail: string) {
  email.value = demoEmail;
  password.value = DEMO_PASSWORD;
}

async function submit() {
  if (!email.value.trim() || !password.value) {
    error.value = "Email and password are required";
    return;
  }

  saving.value = true;
  error.value = "";
  try {
    const user = await auth.login(email.value, password.value);
    await router.replace(
      safeRedirect(route.query.redirect) ?? homeFor(user.role),
    );
  } catch (cause) {
    error.value = errorMessage(cause);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <main class="mx-auto flex max-w-sm flex-col gap-6 p-4 pt-12">
    <h1 class="text-2xl font-semibold">Vacation Management</h1>
    <form class="flex flex-col gap-3" novalidate @submit.prevent="submit">
      <div class="flex flex-col gap-1">
        <Label for="email">Email</Label>
        <Input
          id="email"
          v-model="email"
          type="email"
          autocomplete="username"
        />
      </div>
      <div class="flex flex-col gap-1">
        <Label for="password">Password</Label>
        <Input
          id="password"
          v-model="password"
          type="password"
          autocomplete="current-password"
        />
      </div>
      <ErrorMessage :message="error" />
      <Button type="submit" :disabled="saving">
        {{ saving ? "Logging in…" : "Log in" }}
      </Button>
    </form>

    <section aria-labelledby="demo-heading" class="flex flex-col gap-2">
      <h2 id="demo-heading" class="font-medium">Demo accounts</h2>
      <p class="text-muted-foreground text-sm">
        Password for all of them: <code>{{ DEMO_PASSWORD }}</code>
      </p>
      <ul class="flex flex-col gap-1">
        <li v-for="account in demoAccounts" :key="account.email">
          <Button
            variant="outline"
            class="w-full justify-between"
            @click="fill(account.email)"
          >
            <span>{{ account.email }}</span>
            <span class="text-muted-foreground">{{ account.role }}</span>
          </Button>
        </li>
      </ul>
    </section>
  </main>
</template>
