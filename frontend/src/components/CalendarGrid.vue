<script setup lang="ts">
import type { CalendarItem } from "@/api/types";
import { itemsOnDay, shortDay, WEEKDAYS } from "@/lib/calendar";
import CalendarEntry from "./CalendarEntry.vue";

const props = defineProps<{
  weeks: string[][];
  items: CalendarItem[];
  today: string;
  // YYYY-MM of the month on show; other days are dimmed. Empty in week view.
  month: string;
  maxPerDay: number;
}>();
defineEmits<{ open: [item: CalendarItem]; more: [day: string] }>();

function cell(day: string) {
  const all = itemsOnDay(props.items, day);
  return {
    shown: all.slice(0, props.maxPerDay),
    hidden: Math.max(all.length - props.maxPerDay, 0),
  };
}
</script>

<template>
  <!-- On a narrow screen the days are stacked, so names stay readable. -->
  <table class="w-full table-fixed border-collapse max-md:block">
    <thead class="max-md:sr-only">
      <tr>
        <th
          v-for="name in WEEKDAYS"
          :key="name"
          scope="col"
          class="py-1 text-left text-sm font-medium"
        >
          {{ name }}
        </th>
      </tr>
    </thead>
    <tbody class="max-md:block">
      <tr v-for="week in weeks" :key="week[0]" class="max-md:block">
        <td
          v-for="day in week"
          :key="day"
          :data-day="day"
          :aria-current="day === today ? 'date' : undefined"
          class="h-24 border p-1 align-top max-md:block max-md:h-auto max-md:border-x-0 max-md:border-b-0"
          :class="{
            'bg-muted/50': month && !day.startsWith(month),
            'outline-2 -outline-offset-2 outline-primary': day === today,
          }"
        >
          <div class="flex flex-col gap-1">
            <time
              :datetime="day"
              class="text-xs"
              :class="day === today ? 'font-bold' : 'text-muted-foreground'"
            >
              <span class="max-md:hidden" aria-hidden="true">
                {{ Number(day.slice(8)) }}
              </span>
              <span class="md:sr-only">{{ shortDay(day) }}</span>
              <span v-if="day === today"> Today</span>
            </time>
            <CalendarEntry
              v-for="item in cell(day).shown"
              :key="item.id"
              :item="item"
              @open="$emit('open', item)"
            />
            <button
              v-if="cell(day).hidden"
              type="button"
              class="rounded text-left text-xs underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              :aria-label="`${cell(day).hidden} more on ${shortDay(day)}, show all`"
              @click="$emit('more', day)"
            >
              +{{ cell(day).hidden }} more
            </button>
          </div>
        </td>
      </tr>
    </tbody>
  </table>
</template>
