import { api } from "./client";
import type { Capacity, DateRange, TeamLoad } from "./types";

export async function fetchCapacity(
  { startDate, endDate }: DateRange,
  requestId?: string,
): Promise<Capacity> {
  const { data } = await api.get<Capacity>("/capacity", {
    params: { from: startDate, to: endDate, requestId },
  });
  return data;
}

export async function fetchRequestCapacity(id: string): Promise<TeamLoad> {
  const { data } = await api.get<TeamLoad>(`/requests/${id}/capacity`);
  return data;
}
