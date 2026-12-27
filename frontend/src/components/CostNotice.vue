<script setup lang="ts">
import { TriangleAlert } from "@lucide/vue";
import type { YearCost } from "@/api/types";

// "remaining" is what the server says is free for these dates. While editing,
// that already includes the days the edited request holds.
defineProps<{ years: YearCost[]; editing?: boolean }>();
</script>

<template>
  <ul role="status" class="flex flex-col gap-1 text-sm">
    <li
      v-for="cost in years"
      :key="cost.year"
      :class="{
        'rounded-lg bg-orange-100 p-3 text-orange-900': cost.overBalance,
      }"
    >
      <TriangleAlert
        v-if="cost.overBalance"
        class="mr-1 inline size-4"
        aria-hidden="true"
      />
      <span v-if="cost.overBalance" class="font-medium">Warning: </span>
      {{ cost.year }}: this request takes {{ cost.days }} working
      {{ cost.days === 1 ? "day" : "days" }}. Available now{{
        editing ? ", including the days it already holds" : ""
      }}: {{ cost.remaining }}. Left after this request:
      {{ cost.remaining - cost.days }}.
      <span v-if="cost.overBalance">
        This is over your balance. You can still save.
      </span>
    </li>
  </ul>
</template>
