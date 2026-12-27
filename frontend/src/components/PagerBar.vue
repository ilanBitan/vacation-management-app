<script setup lang="ts">
import { Button } from "@/components/ui/button";

defineProps<{ page: number; pageCount: number }>();
defineEmits<{ go: [page: number] }>();
</script>

<template>
  <nav aria-label="Pages" class="flex items-center justify-between gap-3">
    <Button
      variant="outline"
      :disabled="page <= 1"
      @click="$emit('go', page - 1)"
    >
      Previous
    </Button>
    <span class="text-sm">Page {{ page }} of {{ pageCount }}</span>
    <Button
      variant="outline"
      :disabled="page >= pageCount"
      @click="$emit('go', page + 1)"
    >
      Next
    </Button>
  </nav>
</template>
