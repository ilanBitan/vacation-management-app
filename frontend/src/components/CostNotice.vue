<script setup lang="ts">
import { TriangleAlert } from "@lucide/vue";
import { computed } from "vue";
import type { YearCost } from "@/api/types";
import BalanceYears from "./BalanceYears.vue";

// "remaining" is what the server says is free for these dates. While editing,
// that already includes the days the edited request holds.
const props = defineProps<{ years: YearCost[]; editing?: boolean }>();

const balance = computed(() =>
  props.years.map(({ year, days, remaining }) => ({
    year,
    days,
    available: remaining,
    left: remaining - days,
  })),
);
const over = computed(() => props.years.some((cost) => cost.overBalance));
</script>

<template>
  <div role="status" class="flex flex-col gap-2 text-sm">
    <BalanceYears :years="balance" />
    <p v-if="editing" class="text-muted-foreground">
      Available now includes the days this request already holds.
    </p>
    <p v-if="over" class="flex items-start gap-2 font-medium text-orange-900">
      <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      Warning: this is over your balance. You can still save.
    </p>
  </div>
</template>
