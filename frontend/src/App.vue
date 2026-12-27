<script setup lang="ts">
import { ref } from "vue";
import { RouterView, useRouter } from "vue-router";

// The first navigation waits for GET /auth/me.
const ready = ref(false);
void useRouter()
  .isReady()
  .finally(() => (ready.value = true));
</script>

<template>
  <RouterView v-if="ready" />
  <p v-else role="status" class="text-muted-foreground p-6">Loading…</p>
</template>
