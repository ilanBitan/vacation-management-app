<script setup lang="ts">
import type { ReviewItem } from "@/api/types";
import { Button } from "@/components/ui/button";
import { formatDateRange } from "@/lib/dates";
import CalendarFileButton from "./CalendarFileButton.vue";
import StatusBadge from "./StatusBadge.vue";

defineProps<{ items: ReviewItem[]; busy: boolean }>();
defineEmits<{
  approve: [item: ReviewItem];
  reject: [item: ReviewItem];
  history: [item: ReviewItem];
}>();
</script>

<template>
  <!-- On a narrow screen each row becomes a card, so nothing is cut off. -->
  <table class="w-full text-left text-sm max-md:block">
    <thead class="max-md:sr-only">
      <tr class="border-b">
        <th scope="col" class="py-2 pr-3">Employee</th>
        <th scope="col" class="py-2 pr-3">Dates</th>
        <th scope="col" class="py-2 pr-3">Reason</th>
        <th scope="col" class="py-2 pr-3">Status</th>
        <th scope="col" class="py-2">Actions</th>
      </tr>
    </thead>
    <tbody class="max-md:block">
      <tr
        v-for="item in items"
        :key="item.id"
        class="border-b align-top max-md:mb-3 max-md:block max-md:rounded-lg max-md:border max-md:p-3"
      >
        <td class="py-2 pr-3 font-medium max-md:block max-md:py-1">
          {{ item.employee.name }}
        </td>
        <td class="py-2 pr-3 max-md:block max-md:py-1">
          {{ formatDateRange(item.startDate, item.endDate) }}
        </td>
        <td class="py-2 pr-3 break-words max-md:block max-md:py-1">
          {{ item.reason }}
          <p v-if="item.decisionComment" class="text-muted-foreground">
            Comment: {{ item.decisionComment }}
          </p>
        </td>
        <td class="py-2 pr-3 max-md:block max-md:py-1">
          <StatusBadge :status="item.status" />
        </td>
        <td class="py-2 max-md:block max-md:py-1">
          <div class="flex flex-wrap gap-2">
            <Button
              v-if="item.status === 'PENDING'"
              :disabled="busy"
              :aria-label="`Approve request of ${item.employee.name}, ${formatDateRange(item.startDate, item.endDate)}`"
              @click="$emit('approve', item)"
            >
              Approve
            </Button>
            <Button
              v-if="item.status === 'PENDING'"
              variant="outline"
              :disabled="busy"
              :aria-label="`Reject request of ${item.employee.name}, ${formatDateRange(item.startDate, item.endDate)}`"
              @click="$emit('reject', item)"
            >
              Reject
            </Button>
            <Button
              variant="outline"
              :aria-label="`History of ${item.employee.name}, ${formatDateRange(item.startDate, item.endDate)}`"
              @click="$emit('history', item)"
            >
              History
            </Button>
            <CalendarFileButton
              v-if="item.status === 'APPROVED'"
              :request-id="item.id"
              :label="`${item.employee.name}, ${formatDateRange(item.startDate, item.endDate)}`"
            />
          </div>
        </td>
      </tr>
    </tbody>
  </table>
</template>
