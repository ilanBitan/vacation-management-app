<script setup lang="ts">
import type { TeamLoad } from "@/api/types";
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

defineProps<{ target: ApprovalTarget; load: TeamLoad | null }>();
defineEmits<{ close: []; confirm: [] }>();
</script>

<template>
  <AlertDialog :open="true" @update:open="$emit('close')">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Approve anyway?</AlertDialogTitle>
        <AlertDialogDescription>
          {{ target.employee.name }},
          {{ formatDateRange(target.startDate, target.endDate) }}.
          {{
            load
              ? `Warning: ${limitText(load)}`
              : "Could not check how many teammates are away."
          }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Close</AlertDialogCancel>
        <!-- A plain button: AlertDialogAction closes first, and closing
             clears what is being confirmed. -->
        <Button @click="$emit('confirm')">Approve</Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
