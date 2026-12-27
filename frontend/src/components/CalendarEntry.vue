<script setup lang="ts">
import type { CalendarItem } from "@/api/types";
import { calendarStatuses } from "@/lib/calendarStatus";

defineProps<{ item: CalendarItem }>();
defineEmits<{ open: [] }>();
</script>

<template>
  <button
    type="button"
    class="flex w-full items-center gap-1 rounded px-1.5 py-1 text-left text-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    :class="calendarStatuses[item.status].class"
    :title="`${item.employee.name}, ${calendarStatuses[item.status].label}`"
    @click="$emit('open')"
  >
    <component
      :is="calendarStatuses[item.status].icon"
      class="size-3 shrink-0"
      aria-hidden="true"
    />
    <span class="truncate">{{ item.employee.name }}</span>
    <span class="sr-only">, {{ calendarStatuses[item.status].label }}</span>
  </button>
</template>
