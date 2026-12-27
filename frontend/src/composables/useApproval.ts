import { ref } from "vue";
import { fetchRequestCapacity } from "@/api/capacity";
import { errorMessage } from "@/api/errors";
import { approveRequest } from "@/api/requests";
import type { ReviewItem, TeamLoad } from "@/api/types";

export type ApprovalTarget = Pick<
  ReviewItem,
  "id" | "employee" | "startDate" | "endDate"
>;

// Approving, shared by the review page and the calendar. When the team is
// already at its limit, or that cannot be checked, the validator is asked
// first. It never stops them.
export function useApproval(done: () => Promise<unknown>) {
  const approving = ref(false);
  const actionError = ref("");
  const confirming = ref<{
    target: ApprovalTarget;
    load: TeamLoad | null;
  } | null>(null);

  async function approve(target: ApprovalTarget) {
    confirming.value = null;
    approving.value = true;
    actionError.value = "";
    try {
      await approveRequest(target.id);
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
    const load = await fetchRequestCapacity(target.id).catch(() => null);
    if (load && !load.warning) {
      await approve(target);
      return;
    }
    approving.value = false;
    confirming.value = { target, load };
  }

  return { approving, actionError, confirming, requestApproval, approve };
}
