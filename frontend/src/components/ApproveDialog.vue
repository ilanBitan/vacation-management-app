<script setup lang="ts">
import { computed } from "vue";
import type { RequestBalanceYear, TeamLoad } from "@/api/types";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { ApprovalTarget } from "@/composables/useApproval";
import { limitText } from "@/lib/capacity";
import { formatDateRange } from "@/lib/dates";

const props = defineProps<{
  target: ApprovalTarget;
  // Null when the check could not be loaded.
  load: TeamLoad | null;
  balance: RequestBalanceYear[] | null;
}>();
defineEmits<{ close: []; confirm: [] }>();

const warningClass = "rounded-lg bg-orange-100 p-3 text-orange-900";
const warning = computed(
  () => props.load?.warning || props.balance?.some((year) => year.left < 0),
);
</script>

<template>
  <AlertDialog :open="true" @update:open="$emit('close')">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{ warning ? "Approve anyway?" : "Approve this request?" }}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {{ target.employee.name }},
          {{ formatDateRange(target.startDate, target.endDate) }}.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <div class="flex flex-col gap-2 text-sm">
        <ul v-if="balance" aria-label="Balance" class="flex flex-col gap-1">
          <li
            v-for="year in balance"
            :key="year.year"
            :class="{ [warningClass]: year.left < 0 }"
          >
            <span v-if="year.left < 0" class="font-medium">Warning: </span>
            {{ year.year }}: this request takes {{ year.days }} working
            {{ year.days === 1 ? "day" : "days" }}. Available before it:
            {{ year.available }}. Left after it: {{ year.left }}.
          </li>
        </ul>
        <p v-else>Could not load the balance.</p>
        <p v-if="load" :class="{ [warningClass]: load.warning }">
          <span v-if="load.warning" class="font-medium">Warning: </span>
          {{ limitText(load) }}
        </p>
        <p v-else>Could not check how many teammates are away.</p>
      </div>
      <AlertDialogFooter>
        <AlertDialogCancel>Close</AlertDialogCancel>
        <!-- A plain button: AlertDialogAction closes first, and closing
             clears what is being confirmed. -->
        <Button @click="$emit('confirm')">Approve</Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
