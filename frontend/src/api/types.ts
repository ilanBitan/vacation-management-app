export type Role = "REQUESTER" | "VALIDATOR";

export const STATUSES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
] as const;

export type Status = (typeof STATUSES)[number];

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  annualAllowance: number;
};

export type Employee = Pick<User, "id" | "name">;

export type VacationRequest = {
  id: string;
  startDate: string;
  endDate: string;
  reason: string | null;
  status: Status;
  decisionComment: string | null;
  decidedAt: string | null;
  createdAt: string;
};

export type RequestInput = {
  startDate: string;
  endDate: string;
  reason: string | null;
};

export type ReviewItem = VacationRequest & { employee: Employee };

export type RequestPage = {
  items: ReviewItem[];
  page: number;
  pageSize: number;
  total: number;
};
