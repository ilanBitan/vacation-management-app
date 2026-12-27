<script setup lang="ts">
import { TriangleAlert } from "@lucide/vue";
import type { Capacity, DateRange } from "@/api/types";
import { Button } from "@/components/ui/button";
import { awayText, limitText } from "@/lib/capacity";
import { formatDateRange } from "@/lib/dates";

defineProps<{ capacity: Capacity }>();
defineEmits<{ pick: [range: DateRange] }>();
</script>

<template>
  <div role="status" class="flex flex-col gap-2 text-sm">
    <p v-if="!capacity.warning">{{ awayText(capacity.away) }}</p>
    <div
      v-else
      class="flex flex-col gap-2 rounded-lg bg-orange-100 p-3 text-orange-900"
    >
      <p class="flex items-start gap-2 font-medium">
        <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        Warning: {{ limitText(capacity) }} You can still save.
      </p>
      <template v-if="capacity.suggestions.length">
        <p>Quieter dates:</p>
        <ul class="flex flex-col items-start gap-1">
          <li v-for="found in capacity.suggestions" :key="found.startDate">
            <Button
              type="button"
              variant="outline"
              size="sm"
              @click="$emit('pick', found)"
            >
              {{ formatDateRange(found.startDate, found.endDate) }} ({{
                found.away
              }}
              away)
            </Button>
          </li>
        </ul>
      </template>
    </div>
  </div>
</template>
