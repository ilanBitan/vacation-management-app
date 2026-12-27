import type { TeamLoad } from "@/api/types";

export function awayText(away: number): string {
  if (away === 0) {
    return "No teammates are away on these dates.";
  }
  const people = away === 1 ? "teammate is" : "teammates are";
  return `${away} ${people} away on the busiest day.`;
}

export function limitText({ away, limit }: TeamLoad): string {
  return `${awayText(away)} The team limit is ${limit}.`;
}
