<script setup lang="ts">
import type { HistoryEntry } from "@/api/types";
import { formatDateRange, formatTime } from "@/lib/dates";

defineProps<{ entries: HistoryEntry[] }>();

const actions: Record<HistoryEntry["action"], string> = {
  CREATED: "Created",
  UPDATED: "Edited",
  CANCELLED: "Cancelled",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

function dateText({ details }: HistoryEntry): string {
  if (!("from" in details)) {
    return formatDateRange(details.startDate, details.endDate);
  }
  const { from, to, reasonChanged } = details;
  const before = formatDateRange(from.startDate, from.endDate);
  const after = formatDateRange(to.startDate, to.endDate);
  const dates = before === after ? after : `${before} changed to ${after}`;
  return reasonChanged ? `${dates}. Reason changed.` : dates;
}
</script>

<template>
  <ol class="flex flex-col gap-3 border-l pl-4 text-sm">
    <li v-for="entry in entries" :key="entry.id">
      <p class="font-medium">
        {{ actions[entry.action] }} by {{ entry.actor.name }}
      </p>
      <p>{{ dateText(entry) }}</p>
      <time :datetime="entry.createdAt" class="text-muted-foreground text-xs">
        {{ formatTime(entry.createdAt) }}
      </time>
    </li>
  </ol>
</template>
