<script setup lang="ts">
import { ref } from "vue";
import { errorMessage } from "@/api/errors";
import { cancelRequest } from "@/api/requests";
import type { VacationRequest } from "@/api/types";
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
import { formatDateRange } from "@/lib/dates";
import ErrorMessage from "./ErrorMessage.vue";

const props = defineProps<{ request: VacationRequest }>();
const emit = defineEmits<{ close: []; cancelled: [] }>();

const error = ref("");
const saving = ref(false);

function close() {
  if (!saving.value) {
    emit("close");
  }
}

async function confirm() {
  saving.value = true;
  error.value = "";
  try {
    await cancelRequest(props.request.id);
    emit("cancelled");
  } catch (cause) {
    error.value = errorMessage(cause);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <AlertDialog :open="true" @update:open="close">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Cancel this request?</AlertDialogTitle>
        <AlertDialogDescription>
          {{ formatDateRange(request.startDate, request.endDate) }}. This cannot
          be undone.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <ErrorMessage :message="error" />
      <AlertDialogFooter>
        <AlertDialogCancel :disabled="saving">Keep it</AlertDialogCancel>
        <!-- A plain button, so the dialog stays open if the server refuses. -->
        <Button variant="destructive" :disabled="saving" @click="confirm">
          {{ saving ? "Cancelling…" : "Cancel request" }}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
