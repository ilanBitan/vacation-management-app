<script setup lang="ts">
import { onMounted, ref } from "vue";
import { fetchBalances } from "@/api/balance";
import { errorMessage } from "@/api/errors";
import { fetchMyRequests } from "@/api/requests";
import type { Balance, VacationRequest } from "@/api/types";
import BalanceSummary from "@/components/BalanceSummary.vue";
import CalendarFileButton from "@/components/CalendarFileButton.vue";
import CancelRequestDialog from "@/components/CancelRequestDialog.vue";
import ErrorMessage from "@/components/ErrorMessage.vue";
import HistoryDialog from "@/components/HistoryDialog.vue";
import PageState from "@/components/PageState.vue";
import RequestFormDialog from "@/components/RequestFormDialog.vue";
import StatusBadge from "@/components/StatusBadge.vue";
import { Button } from "@/components/ui/button";
import { formatDateRange } from "@/lib/dates";

const requests = ref<VacationRequest[]>([]);
const balances = ref<Balance[]>([]);
const balanceError = ref("");
const loading = ref(true);
const error = ref("");
// null: the form is closed. No request inside: creating a new one.
const form = ref<{ request?: VacationRequest } | null>(null);
const cancelling = ref<VacationRequest | null>(null);
const historyFor = ref<string | null>(null);

async function load() {
  loading.value = true;
  error.value = "";
  try {
    requests.value = await fetchMyRequests();
  } catch (cause) {
    error.value = errorMessage(cause);
  } finally {
    loading.value = false;
  }
}

// Separate from the list, so a failure here does not hide the requests.
async function loadBalances() {
  balanceError.value = "";
  try {
    balances.value = await fetchBalances();
  } catch (cause) {
    balanceError.value = errorMessage(cause);
  }
}

function loadAll() {
  void load();
  void loadBalances();
}

// Also after closing without saving: a refused change can mean the list is
// out of date, for example when a validator decided the request meanwhile.
function closeAndReload() {
  form.value = null;
  cancelling.value = null;
  loadAll();
}

onMounted(loadAll);
</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-3">
    <h1 class="text-2xl font-semibold">My requests</h1>
    <Button @click="form = {}">New request</Button>
  </div>

  <BalanceSummary v-if="balances.length" :balances="balances" class="pt-4" />
  <ErrorMessage :message="balanceError" />

  <PageState
    :loading="loading"
    :error="error"
    :empty="requests.length === 0"
    empty-text="You have no vacation requests yet."
    @retry="load"
  >
    <ul class="flex flex-col gap-3 pt-4">
      <li
        v-for="request in requests"
        :key="request.id"
        class="flex flex-wrap items-start justify-between gap-3 rounded-lg border p-3"
      >
        <div class="flex min-w-0 flex-col gap-1">
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-medium">
              {{ formatDateRange(request.startDate, request.endDate) }}
            </span>
            <StatusBadge :status="request.status" />
          </div>
          <p v-if="request.reason" class="text-sm break-words">
            {{ request.reason }}
          </p>
          <p
            v-if="request.decisionComment"
            class="text-muted-foreground text-sm break-words"
          >
            Validator comment: {{ request.decisionComment }}
          </p>
        </div>
        <div class="flex flex-wrap gap-2">
          <Button
            variant="outline"
            :aria-label="`History of request ${formatDateRange(request.startDate, request.endDate)}`"
            @click="historyFor = request.id"
          >
            History
          </Button>
          <CalendarFileButton
            v-if="request.status === 'APPROVED'"
            :request-id="request.id"
            :label="formatDateRange(request.startDate, request.endDate)"
          />
          <Button
            v-if="request.status === 'PENDING'"
            variant="outline"
            :aria-label="`Edit request ${formatDateRange(request.startDate, request.endDate)}`"
            @click="form = { request }"
          >
            Edit
          </Button>
          <Button
            v-if="request.status === 'PENDING'"
            variant="outline"
            :aria-label="`Cancel request ${formatDateRange(request.startDate, request.endDate)}`"
            @click="cancelling = request"
          >
            Cancel
          </Button>
        </div>
      </li>
    </ul>
  </PageState>

  <HistoryDialog
    v-if="historyFor"
    :request-id="historyFor"
    @close="historyFor = null"
  />
  <RequestFormDialog
    v-if="form"
    :request="form.request"
    @close="closeAndReload"
    @saved="closeAndReload"
  />
  <CancelRequestDialog
    v-if="cancelling"
    :request="cancelling"
    @close="closeAndReload"
    @cancelled="closeAndReload"
  />
</template>
