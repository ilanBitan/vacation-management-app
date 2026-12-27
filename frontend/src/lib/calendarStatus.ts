import { Check, Clock } from "@lucide/vue";
import type { CalendarItem } from "@/api/types";

// Color is never the only signal: each status also has an icon and a label.
export const calendarStatuses: Record<
  CalendarItem["status"],
  { label: string; icon: typeof Check; class: string }
> = {
  APPROVED: {
    label: "Approved",
    icon: Check,
    class: "bg-green-100 text-green-900",
  },
  PENDING: {
    label: "Pending",
    icon: Clock,
    class: "bg-orange-100 text-orange-900",
  },
};
