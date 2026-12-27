<script setup lang="ts">
import { fetchCost } from "@/api/balance";
import { fetchCapacity } from "@/api/capacity";
import type { DateRange } from "@/api/types";
import { useRangeLookup } from "@/composables/useRangeLookup";
import CapacityNotice from "./CapacityNotice.vue";
import CostNotice from "./CostNotice.vue";
import ErrorMessage from "./ErrorMessage.vue";

// What the requester should know about the chosen dates before saving.
const props = defineProps<{
  startDate: string;
  endDate: string;
  requestId?: string;
}>();
defineEmits<{ pick: [range: DateRange] }>();

const { result: cost, error: costError } = useRangeLookup(
  () => props,
  (range) => fetchCost(range, props.requestId),
);
const { result: capacity, error: capacityError } = useRangeLookup(
  () => props,
  (range) => fetchCapacity(range, props.requestId),
);
</script>

<template>
  <CostNotice v-if="cost" :years="cost" :editing="!!requestId" />
  <CapacityNotice
    v-if="capacity"
    :capacity="capacity"
    @pick="$emit('pick', $event)"
  />
  <!-- Both ask about the same dates, so a refusal is shown once. -->
  <ErrorMessage :message="costError || capacityError" />
</template>
