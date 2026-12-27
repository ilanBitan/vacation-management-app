import { api } from "./client";
import type { Employee } from "./types";

export async function fetchRequesters(): Promise<Employee[]> {
  const { data } = await api.get<{ users: Employee[] }>("/users");
  return data.users;
}
