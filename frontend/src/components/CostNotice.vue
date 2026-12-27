<script setup lang="ts">
import { TriangleAlert } from "@lucide/vue";
import type { YearCost } from "@/api/types";

defineProps<{ years: YearCost[] }>();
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
      {{ cost.year }}: costs {{ cost.days }} working
      {{ cost.days === 1 ? "day" : "days" }}, {{ cost.remaining }} remaining.
      <span v-if="cost.overBalance">
        This is over your balance. You can still save.
      </span>
    </li>
  </ul>
</template>
