<script setup lang="ts">
import { Button } from "@/components/ui/button";
import ErrorMessage from "./ErrorMessage.vue";

defineProps<{
  loading: boolean;
  error: string;
  empty: boolean;
  emptyText: string;
}>();
defineEmits<{ retry: [] }>();
</script>

<template>
  <p v-if="loading" role="status" class="text-muted-foreground py-6">
    Loading…
  </p>
  <div v-else-if="error" class="flex flex-col items-start gap-2 py-6">
    <ErrorMessage :message="error" />
    <Button variant="outline" @click="$emit('retry')">Try again</Button>
  </div>
  <p v-else-if="empty" class="text-muted-foreground py-6">{{ emptyText }}</p>
  <slot v-else />
</template>
