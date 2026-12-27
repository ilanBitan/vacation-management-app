<script setup lang="ts">
import { STATUSES, type Employee, type Status } from "@/api/types";
import { Label } from "@/components/ui/label";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import type { ReviewFilters } from "@/lib/reviewFilters";

const props = defineProps<{ filters: ReviewFilters; employees: Employee[] }>();
const emit = defineEmits<{ change: [filters: ReviewFilters] }>();

// A new filter always starts from the first page.
function change(changes: Partial<ReviewFilters>) {
  emit("change", { ...props.filters, ...changes, page: 1 });
}
</script>

<template>
  <div class="flex flex-wrap gap-4">
    <div class="flex flex-col gap-1">
      <Label for="status-filter">Status</Label>
      <NativeSelect
        id="status-filter"
        :model-value="filters.status ?? ''"
        @update:model-value="
          change({ status: STATUSES.find((s: Status) => s === $event) })
        "
      >
        <NativeSelectOption value="">All statuses</NativeSelectOption>
        <NativeSelectOption
          v-for="status in STATUSES"
          :key="status"
          :value="status"
        >
          {{ status.charAt(0) + status.slice(1).toLowerCase() }}
        </NativeSelectOption>
      </NativeSelect>
    </div>
    <div class="flex flex-col gap-1">
      <Label for="user-filter">Employee</Label>
      <NativeSelect
        id="user-filter"
        :model-value="filters.userId ?? ''"
        @update:model-value="change({ userId: String($event) || undefined })"
      >
        <NativeSelectOption value="">All employees</NativeSelectOption>
        <NativeSelectOption
          v-for="employee in employees"
          :key="employee.id"
          :value="employee.id"
        >
          {{ employee.name }}
        </NativeSelectOption>
      </NativeSelect>
    </div>
  </div>
</template>
