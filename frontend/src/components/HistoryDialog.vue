<script setup lang="ts">
import { onMounted, ref } from "vue";
import { errorMessage } from "@/api/errors";
import { fetchHistory } from "@/api/requests";
import type { HistoryEntry } from "@/api/types";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import HistoryTimeline from "./HistoryTimeline.vue";
import PageState from "./PageState.vue";

const props = defineProps<{ requestId: string }>();
defineEmits<{ close: [] }>();

const entries = ref<HistoryEntry[]>([]);
const loading = ref(true);
const error = ref("");

async function load() {
  loading.value = true;
  error.value = "";
  try {
    entries.value = await fetchHistory(props.requestId);
  } catch (cause) {
    error.value = errorMessage(cause);
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <Dialog :open="true" @update:open="$emit('close')">
    <DialogContent class="max-h-[90dvh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>Request history</DialogTitle>
        <DialogDescription>Who did what, oldest first.</DialogDescription>
      </DialogHeader>
      <PageState
        :loading="loading"
        :error="error"
        :empty="entries.length === 0"
        empty-text="No history for this request."
        @retry="load"
      >
        <HistoryTimeline :entries="entries" />
      </PageState>
    </DialogContent>
  </Dialog>
</template>
