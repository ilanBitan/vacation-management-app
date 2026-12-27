<script setup lang="ts">
import { reactive, ref, watch } from "vue";
import { errorMessage } from "@/api/errors";
import { createRequest, updateRequest } from "@/api/requests";
import type { DateRange, VacationRequest } from "@/api/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  MAX_TEXT_LENGTH,
  toRequestInput,
  validateRequestForm,
  type RequestFormErrors,
} from "@/lib/requestForm";
import DateInsights from "./DateInsights.vue";
import ErrorMessage from "./ErrorMessage.vue";

// Mounted only while open, so the form starts fresh every time.
// Without a request it creates one, with a request it edits it.
const props = defineProps<{ request?: VacationRequest }>();
const emit = defineEmits<{ close: []; saved: [] }>();

const form = reactive({
  startDate: props.request?.startDate ?? "",
  endDate: props.request?.endDate ?? "",
  reason: props.request?.reason ?? "",
});
const fieldErrors = ref<RequestFormErrors>({});
const serverError = ref("");
const saving = ref(false);

// The server's answer was about the old values.
watch(form, () => (serverError.value = ""));

function close() {
  if (!saving.value) {
    emit("close");
  }
}

function pick({ startDate, endDate }: DateRange) {
  form.startDate = startDate;
  form.endDate = endDate;
}

async function save() {
  serverError.value = "";
  fieldErrors.value = validateRequestForm(form);
  if (Object.keys(fieldErrors.value).length > 0) {
    return;
  }

  saving.value = true;
  try {
    const input = toRequestInput(form);
    await (props.request
      ? updateRequest(props.request.id, input)
      : createRequest(input));
    emit("saved");
  } catch (cause) {
    serverError.value = errorMessage(cause);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <Dialog :open="true" @update:open="close">
    <DialogContent class="max-h-[90dvh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>
          {{ request ? "Edit request" : "New vacation request" }}
        </DialogTitle>
        <DialogDescription>
          The first and last day are both part of the vacation.
        </DialogDescription>
      </DialogHeader>

      <form class="flex flex-col gap-3" novalidate @submit.prevent="save">
        <div class="flex flex-col gap-1">
          <Label for="start-date">Start date</Label>
          <Input
            id="start-date"
            v-model="form.startDate"
            type="date"
            :aria-invalid="!!fieldErrors.startDate"
            aria-describedby="start-date-error"
          />
          <ErrorMessage
            id="start-date-error"
            :message="fieldErrors.startDate ?? ''"
          />
        </div>
        <div class="flex flex-col gap-1">
          <Label for="end-date">End date</Label>
          <Input
            id="end-date"
            v-model="form.endDate"
            type="date"
            :min="form.startDate"
            :aria-invalid="!!fieldErrors.endDate"
            aria-describedby="end-date-error"
          />
          <ErrorMessage
            id="end-date-error"
            :message="fieldErrors.endDate ?? ''"
          />
        </div>
        <DateInsights
          :start-date="form.startDate"
          :end-date="form.endDate"
          :request-id="request?.id"
          @pick="pick"
        />
        <div class="flex flex-col gap-1">
          <Label for="reason">Reason (optional)</Label>
          <Textarea
            id="reason"
            v-model="form.reason"
            :maxlength="MAX_TEXT_LENGTH"
            :aria-invalid="!!fieldErrors.reason"
            aria-describedby="reason-error"
          />
          <ErrorMessage id="reason-error" :message="fieldErrors.reason ?? ''" />
        </div>

        <ErrorMessage :message="serverError" />
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            :disabled="saving"
            @click="close"
          >
            Close
          </Button>
          <Button type="submit" :disabled="saving">
            {{ saving ? "Saving…" : "Save" }}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
