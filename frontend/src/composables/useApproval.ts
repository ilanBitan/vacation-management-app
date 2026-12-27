import { ref } from "vue";
import { fetchRequestBalance } from "@/api/balance";
import { fetchRequestCapacity } from "@/api/capacity";
import { errorMessage } from "@/api/errors";
import { approveRequest } from "@/api/requests";
import type { RequestBalanceYear, ReviewItem, TeamLoad } from "@/api/types";

export type ApprovalTarget = Pick<
  ReviewItem,
  "id" | "employee" | "startDate" | "endDate"
>;

// Approving, shared by the review page and the calendar. The validator is always
// asked first, with what the checks found. It never stops them, also when a
// check cannot be loaded.
export function useApproval(done: () => Promise<unknown>) {
  const approving = ref(false);
  const actionError = ref("");
  const confirming = ref<{
    target: ApprovalTarget;
    load: TeamLoad | null;
    balance: RequestBalanceYear[] | null;
  } | null>(null);

  async function approve(target: ApprovalTarget) {
    confirming.value = null;
    approving.value = true;
    actionError.value = "";
    try {
      await approveRequest(target.id, target);
    } catch (cause) {
      actionError.value = errorMessage(cause);
    }
    // Also after a refusal: someone else may have decided it already.
    await done();
    approving.value = false;
  }

  async function requestApproval(target: ApprovalTarget) {
    approving.value = true;
    actionError.value = "";
    const [load, balance] = await Promise.all([
      fetchRequestCapacity(target.id).catch(() => null),
      fetchRequestBalance(target.id).catch(() => null),
    ]);
    approving.value = false;
    confirming.value = { target, load, balance };
  }

  return { approving, actionError, confirming, requestApproval, approve };
}
