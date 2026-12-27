<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import type { CalendarItem } from "@/api/types";
import ApproveDialog from "@/components/ApproveDialog.vue";
import CalendarDetails from "@/components/CalendarDetails.vue";
import CalendarEntry from "@/components/CalendarEntry.vue";
import CalendarGrid from "@/components/CalendarGrid.vue";
import ErrorMessage from "@/components/ErrorMessage.vue";
import HistoryDialog from "@/components/HistoryDialog.vue";
import PageState from "@/components/PageState.vue";
import RejectDialog from "@/components/RejectDialog.vue";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useApproval } from "@/composables/useApproval";
import { useCalendarItems } from "@/composables/useCalendarItems";
import {
  dayLabel,
  itemsOnDay,
  monthTitle,
  monthWeeks,
  shiftDate,
  todayLocal,
  weekDays,
  type CalendarView,
} from "@/lib/calendar";
import { parseCalendarQuery, toCalendarQuery } from "@/lib/calendarQuery";
import { calendarStatuses } from "@/lib/calendarStatus";
import { formatDate, formatDateRange } from "@/lib/dates";
import { useAuthStore } from "@/stores/auth";

const MAX_PER_DAY_IN_MONTH = 3;

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const today = ref(todayLocal());
// The URL is the only place the view and the date are kept.
const state = computed(() => parseCalendarQuery(route.query, today.value));
const weeks = computed(() =>
  state.value.view === "month"
    ? monthWeeks(state.value.date)
    : [weekDays(state.value.date)],
);
const title = computed(() =>
  state.value.view === "month"
    ? monthTitle(state.value.date)
    : formatDateRange(weeks.value[0]![0]!, weeks.value[0]![6]!),
);

const { items, loading, error, load } = useCalendarItems();
// At most one dialog is open: a day's full list, details, or the rejection.
const openDay = ref<string | null>(null);
const selected = ref<CalendarItem | null>(null);
const rejecting = ref<CalendarItem | null>(null);
const historyFor = ref<string | null>(null);

const { approving, actionError, confirming, requestApproval, approve } =
  useApproval(reload);

function reload() {
  return load(weeks.value[0]![0]!, weeks.value.at(-1)![6]!);
}

function show(view: CalendarView, date: string) {
  return router.push({
    name: "calendar",
    query: toCalendarQuery({ view, date }),
  });
}

function showToday() {
  today.value = todayLocal();
  void show(state.value.view, today.value);
}

function step(direction: 1 | -1) {
  const { view, date } = state.value;
  void show(view, shiftDate(view, date, direction));
}

function openDetails(item: CalendarItem) {
  openDay.value = null;
  selected.value = item;
}

async function startApproving(item: CalendarItem) {
  await requestApproval(item);
  selected.value = null;
}

function showHistory(item: CalendarItem) {
  selected.value = null;
  historyFor.value = item.id;
}

function startRejecting(item: CalendarItem) {
  selected.value = null;
  actionError.value = "";
  rejecting.value = item;
}

function closeRejectDialog() {
  rejecting.value = null;
  void reload();
}

function showChanged(message: string) {
  actionError.value = message;
  closeRejectDialog();
}

// The route is shared by all pages, so ignore the change that leaves this one.
watch(
  () => route.fullPath,
  () => {
    if (route.name === "calendar") {
      actionError.value = "";
      openDay.value = selected.value = rejecting.value = null;
      confirming.value = historyFor.value = null;
      void reload();
    }
  },
  { immediate: true },
);
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-semibold">Calendar</h1>
      <div role="group" aria-label="View" class="flex gap-2">
        <Button
          v-for="view in ['month', 'week'] as const"
          :key="view"
          :variant="state.view === view ? 'default' : 'outline'"
          :aria-pressed="state.view === view"
          @click="show(view, state.date)"
        >
          {{ view === "month" ? "Month" : "Week" }}
        </Button>
      </div>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-3">
      <h2 class="text-lg font-medium" aria-live="polite">{{ title }}</h2>
      <div class="flex gap-2">
        <Button
          variant="outline"
          :aria-label="`Previous ${state.view}`"
          @click="step(-1)"
        >
          Previous
        </Button>
        <Button variant="outline" @click="showToday">Today</Button>
        <Button
          variant="outline"
          :aria-label="`Next ${state.view}`"
          @click="step(1)"
        >
          Next
        </Button>
      </div>
    </div>

    <ul aria-label="Legend" class="flex gap-3 text-xs">
      <li
        v-for="status in calendarStatuses"
        :key="status.label"
        class="flex items-center gap-1 rounded px-1.5 py-1"
        :class="status.class"
      >
        <component :is="status.icon" class="size-3" aria-hidden="true" />
        {{ status.label }}
      </li>
    </ul>

    <ErrorMessage :message="actionError" />

    <PageState
      :loading="loading"
      :error="error"
      :empty="false"
      empty-text=""
      @retry="reload"
    >
      <p v-if="items.length === 0" class="text-muted-foreground">
        No vacations in this {{ state.view }}.
      </p>
      <CalendarGrid
        :weeks="weeks"
        :items="items"
        :today="today"
        :month="state.view === 'month' ? state.date.slice(0, 7) : ''"
        :max-per-day="
          state.view === 'month' ? MAX_PER_DAY_IN_MONTH : items.length
        "
        @open="openDetails"
        @more="openDay = $event"
      />
    </PageState>

    <Dialog v-if="openDay" :open="true" @update:open="openDay = null">
      <DialogContent class="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{{ dayLabel(openDay) }}</DialogTitle>
          <DialogDescription
            >Everyone away on {{ formatDate(openDay) }}</DialogDescription
          >
        </DialogHeader>
        <ul class="flex flex-col gap-2">
          <li v-for="item in itemsOnDay(items, openDay)" :key="item.id">
            <CalendarEntry :item="item" @open="openDetails(item)" />
          </li>
        </ul>
      </DialogContent>
    </Dialog>

    <Dialog
      v-if="selected && auth.user"
      :open="true"
      @update:open="selected = null"
    >
      <DialogContent class="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Vacation details</DialogTitle>
          <DialogDescription>{{ selected.employee.name }}</DialogDescription>
        </DialogHeader>
        <CalendarDetails
          :item="selected"
          :role="auth.user.role"
          :mine="selected.employee.id === auth.user.id"
          :busy="approving"
          @approve="startApproving(selected)"
          @reject="startRejecting(selected)"
          @history="showHistory(selected)"
        />
      </DialogContent>
    </Dialog>

    <HistoryDialog
      v-if="historyFor"
      :request-id="historyFor"
      @close="historyFor = null"
    />
    <ApproveDialog
      v-if="confirming"
      :target="confirming.target"
      :load="confirming.load"
      :balance="confirming.balance"
      @close="confirming = null"
      @confirm="approve(confirming.target)"
    />
    <RejectDialog
      v-if="rejecting"
      :request="rejecting"
      @close="closeRejectDialog"
      @rejected="closeRejectDialog"
      @changed="showChanged"
    />
  </div>
</template>
