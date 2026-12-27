<script setup lang="ts">
import type { CalendarItem, Role } from "@/api/types";
import { Button } from "@/components/ui/button";
import { formatDateRange } from "@/lib/dates";
import StatusBadge from "./StatusBadge.vue";

defineProps<{ item: CalendarItem; role: Role; busy: boolean }>();
defineEmits<{ approve: []; reject: [] }>();
</script>

<template>
  <div class="flex flex-col gap-4">
    <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
      <dt class="text-muted-foreground">Employee</dt>
      <dd>{{ item.employee.name }}</dd>
      <dt class="text-muted-foreground">Dates</dt>
      <dd>{{ formatDateRange(item.startDate, item.endDate) }}</dd>
      <dt class="text-muted-foreground">Days</dt>
      <dd>{{ item.days }}</dd>
      <dt class="text-muted-foreground">Status</dt>
      <dd><StatusBadge :status="item.status" /></dd>
      <template v-if="item.reason">
        <dt class="text-muted-foreground">Reason</dt>
        <dd class="break-words">{{ item.reason }}</dd>
      </template>
    </dl>
    <!-- Hiding the buttons is convenience; the server checks the role. -->
    <div
      v-if="role === 'VALIDATOR' && item.status === 'PENDING'"
      class="flex justify-end gap-2"
    >
      <Button variant="outline" :disabled="busy" @click="$emit('reject')">
        Reject
      </Button>
      <Button :disabled="busy" @click="$emit('approve')">Approve</Button>
    </div>
  </div>
</template>
