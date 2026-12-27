import { validateStartupEnvironment } from "../config/env.js";
import { today } from "../config/today.js";
import { initializeDataSource } from "../data-source.js";
import type { User } from "../entities/User.js";
import { findUserById } from "../repositories/userRepository.js";
import { findBlockingRequests } from "../repositories/vacationRequestRepository.js";
import { balanceFor, workingDaysIn, yearsOf } from "../rules/balanceRules.js";
import {
  assertEndNotBeforeStart,
  assertRealDate,
  assertWithinDateLimits,
  type DateRange,
} from "../rules/vacationRules.js";
import { findExistingRequest } from "./requestLookup.js";

// PENDING and APPROVED requests are the ones that take days from the balance.
async function findBooked(userId: string) {
  const { manager } = await initializeDataSource();
  return findBlockingRequests(manager, userId);
}

// What the range takes from each year, and what is free there without it.
function costByYear(
  range: DateRange,
  allowance: number,
  booked: Awaited<ReturnType<typeof findBooked>>,
  weekendDays: readonly number[],
) {
  return yearsOf(range).map((year) => ({
    year,
    days: workingDaysIn(range, year, weekendDays),
    remaining: balanceFor(year, allowance, booked, weekendDays).remaining,
  }));
}

// This year, next year, and any later year that already has a request.
export async function getBalances(user: User) {
  const { APP_TIMEZONE, WEEKEND_DAYS } = validateStartupEnvironment();
  const booked = await findBooked(user.id);
  const thisYear = Number(today(APP_TIMEZONE).slice(0, 4));
  const years = new Set([
    thisYear,
    thisYear + 1,
    ...booked
      .flatMap(({ startDate, endDate }) => [startDate, endDate])
      .map((day) => Number(day.slice(0, 4)))
      .filter((year) => year > thisYear),
  ]);

  return [...years]
    .sort((a, b) => a - b)
    .map((year) =>
      balanceFor(year, user.annualAllowance, booked, WEEKEND_DAYS),
    );
}

// What the chosen dates would take from each year. Going over only warns.
export async function getCost(
  user: User,
  range: DateRange,
  editedRequestId?: string,
) {
  assertRealDate(range.startDate);
  assertRealDate(range.endDate);
  assertEndNotBeforeStart(range);
  const { APP_TIMEZONE, WEEKEND_DAYS } = validateStartupEnvironment();
  assertWithinDateLimits(range, today(APP_TIMEZONE));
  // The edited request gives its own days back before the new ones are taken.
  const booked = (await findBooked(user.id)).filter(
    (request) => request.id !== editedRequestId,
  );

  return costByYear(range, user.annualAllowance, booked, WEEKEND_DAYS).map(
    (cost) => ({ ...cost, overBalance: cost.days > cost.remaining }),
  );
}

// For a validator deciding: what the employee has without this request, and
// what is left with it. The request is already booked, so it is left out first.
export async function getRequestBalance(requestId: string) {
  const { manager } = await initializeDataSource();
  const request = await findExistingRequest(manager, requestId);
  const owner = await findUserById(request.userId);
  if (!owner) {
    throw new Error(`Request ${request.id} has no owner`);
  }
  const { WEEKEND_DAYS } = validateStartupEnvironment();
  const others = (await findBooked(owner.id)).filter(
    (booked) => booked.id !== request.id,
  );

  return costByYear(request, owner.annualAllowance, others, WEEKEND_DAYS).map(
    ({ year, days, remaining }) => ({
      year,
      days,
      available: remaining,
      left: remaining - days,
    }),
  );
}
