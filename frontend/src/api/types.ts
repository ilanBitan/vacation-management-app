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

export type CalendarItem = {
  id: string;
  employee: Employee;
  startDate: string;
  endDate: string;
  days: number;
  status: Extract<Status, "PENDING" | "APPROVED">;
  // Missing when the viewer may not read it.
  reason?: string | null;
};

export type DateRange = { startDate: string; endDate: string };

export type TeamLoad = {
  // Teammates away on the busiest of the chosen days.
  away: number;
  limit: number;
  warning: boolean;
};

export type Capacity = TeamLoad & {
  suggestions: (DateRange & { away: number })[];
};

export type Balance = {
  year: number;
  allowance: number;
  used: number;
  pending: number;
  remaining: number;
};

export type YearCost = {
  year: number;
  days: number;
  remaining: number;
  overBalance: boolean;
};

// One year of a request, as the validator sees it before deciding.
export type RequestBalanceYear = {
  year: number;
  days: number;
  available: number;
  left: number;
};

export type HistoryEntry = {
  id: string;
  action: "CREATED" | "UPDATED" | "CANCELLED" | "APPROVED" | "REJECTED";
  actor: Employee;
  createdAt: string;
  // An edit has the old and new dates, everything else the dates at the time.
  details:
    DateRange | { from: DateRange; to: DateRange; reasonChanged: boolean };
};

export type Notification = {
  id: string;
  requestId: string;
  message: string;
  readAt: string | null;
  createdAt: string;
};
