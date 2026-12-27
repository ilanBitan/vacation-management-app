<script setup lang="ts">
import type { RequestBalanceYear } from "@/api/types";
import DetailRow from "./DetailRow.vue";

// What a request does to the balance. The year is named only when the request
// touches more than one.
defineProps<{ years: RequestBalanceYear[] }>();
</script>

<template>
  <div v-for="year in years" :key="year.year" class="flex flex-col gap-1">
    <h3 v-if="years.length > 1" class="font-medium">{{ year.year }}</h3>
    <dl class="flex flex-col gap-1">
      <DetailRow label="This request">
        {{ year.days }} working {{ year.days === 1 ? "day" : "days" }}
      </DetailRow>
      <DetailRow label="Available now">{{ year.available }}</DetailRow>
      <DetailRow label="Left after approval" strong :warning="year.left < 0">
        {{ year.left }}
      </DetailRow>
    </dl>
  </div>
</template>
