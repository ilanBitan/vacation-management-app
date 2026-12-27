<script setup lang="ts">
import { fetchCapacity } from "@/api/capacity";
import type { DateRange } from "@/api/types";
import { useRangeLookup } from "@/composables/useRangeLookup";
import CapacityNotice from "./CapacityNotice.vue";
import ErrorMessage from "./ErrorMessage.vue";

// What the requester should know about the chosen dates before saving.
const props = defineProps<{
  startDate: string;
  endDate: string;
  requestId?: string;
}>();
defineEmits<{ pick: [range: DateRange] }>();

const { result: capacity, error } = useRangeLookup(
  () => props,
  (range) => fetchCapacity(range, props.requestId),
);
</script>

<template>
  <CapacityNotice
    v-if="capacity"
    :capacity="capacity"
    @pick="$emit('pick', $event)"
  />
  <ErrorMessage :message="error" />
</template>
