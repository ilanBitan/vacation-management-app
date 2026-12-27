<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { errorMessage } from "@/api/errors";
import { fetchRequestPage } from "@/api/requests";
import type { Employee, RequestPage, ReviewItem } from "@/api/types";
import { fetchRequesters } from "@/api/users";
import ApproveDialog from "@/components/ApproveDialog.vue";
import ErrorMessage from "@/components/ErrorMessage.vue";
import HistoryDialog from "@/components/HistoryDialog.vue";
import PagerBar from "@/components/PagerBar.vue";
import PageState from "@/components/PageState.vue";
import RejectDialog from "@/components/RejectDialog.vue";
import ReviewFiltersBar from "@/components/ReviewFiltersBar.vue";
import ReviewTable from "@/components/ReviewTable.vue";
import { useApproval } from "@/composables/useApproval";
import {
  lastPage,
  PAGE_SIZE,
  parseReviewQuery,
  toReviewQuery,
  type ReviewFilters,
} from "@/lib/reviewFilters";

const route = useRoute();
const router = useRouter();
// The URL is the only place the filters and the page are kept.
const filters = computed(() => parseReviewQuery(route.query));

const result = ref<RequestPage | null>(null);
const employees = ref<Employee[]>([]);
const loading = ref(true);
const error = ref("");
const employeesError = ref("");
const rejecting = ref<ReviewItem | null>(null);
const historyFor = ref<string | null>(null);
let latestLoad = 0;
const { approving, actionError, confirming, requestApproval, approve } =
  useApproval(load);

async function load() {
  const current = ++latestLoad;
  loading.value = true;
  error.value = "";
  try {
    const page = await fetchRequestPage({
      ...filters.value,
      pageSize: PAGE_SIZE,
    });
    // A slower answer for older filters must not replace a newer one.
    if (current !== latestLoad) {
      return;
    }
    // Deciding the only request on the last page leaves that page empty.
    if (page.items.length === 0 && page.page > lastPage(page.total)) {
      await show({ ...filters.value, page: lastPage(page.total) }, true);
      return;
    }
    result.value = page;
  } catch (cause) {
    if (current === latestLoad) {
      error.value = errorMessage(cause);
    }
  }
  if (current === latestLoad) {
    loading.value = false;
  }
}

async function show(next: ReviewFilters, replace = false) {
  // Replacing is our own page correction, so keep the message about the action.
  if (!replace) {
    actionError.value = "";
  }
  const location = { name: "review", query: toReviewQuery(next) };
  await (replace ? router.replace(location) : router.push(location));
}

function closeRejectDialog() {
  rejecting.value = null;
  void load();
}

function startRejecting(item: ReviewItem) {
  actionError.value = "";
  rejecting.value = item;
}

function showChanged(message: string) {
  actionError.value = message;
  closeRejectDialog();
}

async function loadEmployees() {
  try {
    employees.value = await fetchRequesters();
  } catch (cause) {
    employeesError.value = errorMessage(cause);
  }
}

// The route is shared by all pages, so ignore the change that leaves this one.
watch(
  () => route.fullPath,
  () => {
    if (route.name === "review") {
      void load();
    }
  },
  { immediate: true },
);
onMounted(loadEmployees);
</script>

<template>
  <div class="flex flex-col gap-4">
    <h1 class="text-2xl font-semibold">Review requests</h1>
    <ReviewFiltersBar
      :filters="filters"
      :employees="employees"
      @change="show"
    />
    <ErrorMessage :message="employeesError" />
    <ErrorMessage :message="actionError" />

    <PageState
      :loading="loading"
      :error="error"
      :empty="result?.items.length === 0"
      empty-text="No requests match these filters."
      @retry="load"
    >
      <template v-if="result">
        <ReviewTable
          :items="result.items"
          :busy="approving"
          @approve="requestApproval"
          @reject="startRejecting"
          @history="historyFor = $event.id"
        />
        <PagerBar
          :page="result.page"
          :page-count="lastPage(result.total)"
          @go="(page: number) => show({ ...filters, page })"
        />
      </template>
    </PageState>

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
