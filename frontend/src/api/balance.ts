import { api } from "./client";
import type { Balance, DateRange, YearCost } from "./types";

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
