import { api } from "./client";
import type { Balance, DateRange, RequestBalanceYear, YearCost } from "./types";

export async function fetchBalances(): Promise<Balance[]> {
  const { data } = await api.get<{ balances: Balance[] }>("/balance");
  return data.balances;
}

export async function fetchCost(
  { startDate, endDate }: DateRange,
  requestId?: string,
): Promise<YearCost[]> {
  const { data } = await api.get<{ years: YearCost[] }>("/balance/cost", {
    params: { from: startDate, to: endDate, requestId },
  });
  return data.years;
}

export async function fetchRequestBalance(
  id: string,
): Promise<RequestBalanceYear[]> {
  const { data } = await api.get<{ years: RequestBalanceYear[] }>(
    `/requests/${id}/balance`,
  );
  return data.years;
}
