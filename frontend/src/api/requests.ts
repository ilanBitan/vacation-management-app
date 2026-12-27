import { api } from "./client";
import type {
  DateRange,
  HistoryEntry,
  RequestInput,
  RequestPage,
  Status,
  VacationRequest,
} from "./types";

export async function fetchMyRequests(): Promise<VacationRequest[]> {
  const { data } = await api.get<{ requests: VacationRequest[] }>(
    "/requests/mine",
  );
  return data.requests;
}

export async function createRequest(input: RequestInput): Promise<void> {
  await api.post("/requests", input);
}

export async function updateRequest(
  id: string,
  input: RequestInput,
): Promise<void> {
  await api.put(`/requests/${id}`, input);
}

export async function cancelRequest(id: string): Promise<void> {
  await api.post(`/requests/${id}/cancel`);
}

export async function fetchRequestPage(params: {
  status?: Status;
  userId?: string;
  page: number;
  pageSize: number;
}): Promise<RequestPage> {
  const { data } = await api.get<RequestPage>("/requests", { params });
  return data;
}

// Both decisions send the dates the validator saw, so the server can refuse
// them if the employee has changed the dates since.
export async function approveRequest(
  id: string,
  { startDate, endDate }: DateRange,
): Promise<void> {
  await api.post(`/requests/${id}/approve`, { startDate, endDate });
}

export async function rejectRequest(
  id: string,
  { startDate, endDate }: DateRange,
  comment: string,
): Promise<void> {
  await api.post(`/requests/${id}/reject`, { startDate, endDate, comment });
}

export async function fetchHistory(id: string): Promise<HistoryEntry[]> {
  const { data } = await api.get<{ entries: HistoryEntry[] }>(
    `/requests/${id}/history`,
  );
  return data.entries;
}

// Through the shared client, so an error is never saved as if it were the file.
export async function fetchCalendarFile(
  id: string,
): Promise<{ name: string; content: string }> {
  const { data, headers } = await api.get<string>(`/requests/${id}/ics`);
  const name = /filename="([^"]+)"/.exec(
    String(headers["content-disposition"]),
  )?.[1];
  return { name: name ?? "vacation.ics", content: data };
}
