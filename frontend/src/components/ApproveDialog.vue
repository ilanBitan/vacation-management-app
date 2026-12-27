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
import { formatDateRange } from "@/lib/dates";
import BalanceYears from "./BalanceYears.vue";
import DetailRow from "./DetailRow.vue";

const props = defineProps<{
  target: ApprovalTarget;
  // Null when the check could not be loaded.
  load: TeamLoad | null;
  balance: RequestBalanceYear[] | null;
}>();
defineEmits<{ close: []; confirm: [] }>();

const warning = computed(
  () => props.load?.warning || props.balance?.some((year) => year.left < 0),
);
</script>

<template>
  <AlertDialog :open="true" @update:open="$emit('close')">
    <AlertDialogContent class="max-h-[90dvh] overflow-y-auto">
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{ warning ? "Approve anyway?" : "Approve this request?" }}
        </AlertDialogTitle>
        <AlertDialogDescription>
          Check the details before you decide.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <div class="flex flex-col gap-2 text-sm">
        <dl class="flex flex-col gap-1">
          <DetailRow label="Employee">{{ target.employee.name }}</DetailRow>
          <DetailRow label="Dates">
            {{ formatDateRange(target.startDate, target.endDate) }}
          </DetailRow>
        </dl>
        <BalanceYears v-if="balance" :years="balance" />
        <p v-else>Could not load the balance.</p>
        <dl v-if="load">
          <DetailRow label="Teammates away" :warning="load.warning">
            {{ load.away }} (team limit {{ load.limit }})
          </DetailRow>
        </dl>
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
