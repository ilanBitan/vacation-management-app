import { ref, watch } from "vue";
import { errorMessage } from "@/api/errors";
import type { DateRange } from "@/api/types";

// Asks the server about the chosen dates every time they change. Nothing is
// asked until both dates are there and in order.
export function useRangeLookup<T>(
  range: () => DateRange,
  lookup: (range: DateRange) => Promise<T>,
) {
  const result = ref<T | null>(null);
  const error = ref("");
  let latest = 0;

  watch(
    () => [range().startDate, range().endDate] as const,
    async ([startDate, endDate]) => {
      const current = ++latest;
      result.value = null;
      error.value = "";
      if (!startDate || !endDate || endDate < startDate) {
        return;
      }
      try {
        const answer = await lookup({ startDate, endDate });
        // A slow answer for dates the user changed must not be shown.
        if (current === latest) {
          result.value = answer;
        }
      } catch (cause) {
        if (current === latest) {
          error.value = errorMessage(cause);
        }
      }
    },
    { immediate: true },
  );

  return { result, error };
}
