<script setup lang="ts">
import { ref } from "vue";
import { errorMessage, hasErrorCode } from "@/api/errors";
import { rejectRequest } from "@/api/requests";
import type { ReviewItem } from "@/api/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDateRange } from "@/lib/dates";
import { MAX_TEXT_LENGTH } from "@/lib/requestForm";
import ErrorMessage from "./ErrorMessage.vue";

const props = defineProps<{
  request: Pick<ReviewItem, "id" | "employee" | "startDate" | "endDate">;
}>();
const emit = defineEmits<{
  close: [];
  rejected: [];
  // The dates on screen are old, so the page has to take over.
  changed: [message: string];
}>();

const comment = ref("");
const error = ref("");
const saving = ref(false);

function close() {
  if (!saving.value) {
    emit("close");
  }
}

async function reject() {
  if (!comment.value.trim()) {
    error.value = "A rejection needs a comment";
    return;
  }

  saving.value = true;
  error.value = "";
  try {
    await rejectRequest(props.request.id, props.request, comment.value.trim());
    emit("rejected");
  } catch (cause) {
    if (hasErrorCode(cause, "REQUEST_CHANGED")) {
      emit("changed", errorMessage(cause));
      return;
    }
    error.value = errorMessage(cause);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <Dialog :open="true" @update:open="close">
    <DialogContent class="max-h-[90dvh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>Reject request</DialogTitle>
        <DialogDescription>
          {{ request.employee.name }},
          {{ formatDateRange(request.startDate, request.endDate) }}
        </DialogDescription>
      </DialogHeader>
      <form class="flex flex-col gap-3" @submit.prevent="reject">
        <div class="flex flex-col gap-1">
          <Label for="comment">Comment (required)</Label>
          <Textarea
            id="comment"
            v-model="comment"
            required
            :maxlength="MAX_TEXT_LENGTH"
          />
        </div>
        <ErrorMessage :message="error" />
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            :disabled="saving"
            @click="close"
          >
            Close
          </Button>
          <Button type="submit" variant="destructive" :disabled="saving">
            {{ saving ? "Rejecting…" : "Reject" }}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
