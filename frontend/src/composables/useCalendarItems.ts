import { ref } from "vue";
import { fetchCalendar } from "@/api/calendar";
import { errorMessage } from "@/api/errors";
import type { CalendarItem } from "@/api/types";

export function useCalendarItems() {
  const items = ref<CalendarItem[]>([]);
  const loading = ref(true);
  const error = ref("");
  let latestLoad = 0;

  async function load(from: string, to: string): Promise<void> {
    const current = ++latestLoad;
    loading.value = true;
    error.value = "";
    try {
      const result = await fetchCalendar(from, to);
      // A slow answer for a month the user left must not replace a newer one.
      if (current === latestLoad) {
        items.value = result;
      }
    } catch (cause) {
      if (current === latestLoad) {
        error.value = errorMessage(cause);
      }
    }
    if (current === latestLoad) {
      loading.value = false;
    }
  }

  return { items, loading, error, load };
}
