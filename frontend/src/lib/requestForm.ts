import type { RequestInput } from "@/api/types";

export const MAX_TEXT_LENGTH = 500;

export type RequestForm = {
  startDate: string;
  endDate: string;
  reason: string;
};

export type RequestFormErrors = Partial<Record<keyof RequestForm, string>>;

// Only what can be told without the server. Whether a date is in the past or
// overlaps another request is the server's decision.
export function validateRequestForm(form: RequestForm): RequestFormErrors {
  const errors: RequestFormErrors = {};
  if (!form.startDate) {
    errors.startDate = "Choose a start date";
  }
  if (!form.endDate) {
    errors.endDate = "Choose an end date";
  } else if (form.startDate && form.endDate < form.startDate) {
    errors.endDate = "End date must be on or after the start date";
  }
  if (form.reason.trim().length > MAX_TEXT_LENGTH) {
    errors.reason = `Reason can be at most ${MAX_TEXT_LENGTH} characters`;
  }
  return errors;
}

export function toRequestInput(form: RequestForm): RequestInput {
  return {
    startDate: form.startDate,
    endDate: form.endDate,
    reason: form.reason.trim() || null,
  };
}
