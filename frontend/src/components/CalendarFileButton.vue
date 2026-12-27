<script setup lang="ts">
import { ref } from "vue";
import { errorMessage } from "@/api/errors";
import { fetchCalendarFile } from "@/api/requests";
import { Button } from "@/components/ui/button";
import { saveFile } from "@/lib/saveFile";
import ErrorMessage from "./ErrorMessage.vue";

const props = defineProps<{ requestId: string; label: string }>();

const error = ref("");
const downloading = ref(false);

async function download() {
  error.value = "";
  downloading.value = true;
  try {
    const { name, content } = await fetchCalendarFile(props.requestId);
    saveFile(name, content, "text/calendar");
  } catch (cause) {
    error.value = errorMessage(cause);
  } finally {
    downloading.value = false;
  }
}
</script>

<template>
  <div class="flex flex-col gap-1">
    <Button
      variant="outline"
      :disabled="downloading"
      :aria-label="`Add to calendar: ${label}`"
      @click="download"
    >
      Add to calendar
    </Button>
    <ErrorMessage :message="error" />
  </div>
</template>
