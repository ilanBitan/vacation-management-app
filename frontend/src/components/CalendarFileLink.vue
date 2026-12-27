<script setup lang="ts">
import { calendarFileUrl } from "@/api/requests";
import { Button } from "@/components/ui/button";

defineProps<{ requestId: string; label: string }>();
</script>

<template>
  <Button as-child variant="outline">
    <a
      :href="calendarFileUrl(requestId)"
      :aria-label="`Add to calendar: ${label}`"
      download
    >
      Add to calendar
    </a>
  </Button>
</template>
