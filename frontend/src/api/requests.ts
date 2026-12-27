import { api } from "./client";
import type {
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

export async function approveRequest(id: string): Promise<void> {
  await api.post(`/requests/${id}/approve`);
}

export async function rejectRequest(
  id: string,
  comment: string,
): Promise<void> {
  await api.post(`/requests/${id}/reject`, { comment });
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
