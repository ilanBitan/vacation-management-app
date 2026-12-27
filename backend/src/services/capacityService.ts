import { validateStartupEnvironment } from "../config/env.js";
import { today } from "../config/today.js";
import { initializeDataSource } from "../data-source.js";
import {
  findBlockingRequests,
  findRequestsInRange,
} from "../repositories/vacationRequestRepository.js";
import {
  busiestDayCount,
  reachesTeamLimit,
  suggestRanges,
  SUGGESTION_WINDOW_DAYS,
} from "../rules/capacityRules.js";
import { addDays } from "../rules/dates.js";
import {
  assertEndNotBeforeStart,
  assertRealDate,
  assertWithinDateLimits,
  type DateRange,
} from "../rules/vacationRules.js";
import { findExistingRequest } from "./requestLookup.js";

// Everyone else's vacations near the range, wide enough for the suggestions.
async function findOthersNear(userId: string, range: DateRange) {
  const { manager } = await initializeDataSource();
  const from = addDays(range.startDate, -SUGGESTION_WINDOW_DAYS);
  const nearby = await findRequestsInRange(manager, {
    // PostgreSQL has no year 0.
    startDate: from < "0001-01-01" ? "0001-01-01" : from,
    endDate: addDays(range.endDate, SUGGESTION_WINDOW_DAYS),
  });
  return nearby.filter((request) => request.userId !== userId);
}

function summarize(range: DateRange, others: readonly DateRange[]) {
  const { TEAM_MAX_AWAY } = validateStartupEnvironment();
  const away = busiestDayCount(range, others);
  return {
    away,
    limit: TEAM_MAX_AWAY,
    warning: reachesTeamLimit(away, TEAM_MAX_AWAY),
  };
}

// For a requester choosing dates. It only warns, so nothing here refuses dates
// that are full.
export async function getCapacity(
  userId: string,
  range: DateRange,
  editedRequestId?: string,
) {
  assertRealDate(range.startDate);
  assertRealDate(range.endDate);
  assertEndNotBeforeStart(range);
  const { APP_TIMEZONE, WEEKEND_DAYS } = validateStartupEnvironment();
  const currentDay = today(APP_TIMEZONE);
  assertWithinDateLimits(range, currentDay);

  const others = await findOthersNear(userId, range);
  const summary = summarize(range, others);
  if (!summary.warning) {
    return { ...summary, suggestions: [] };
  }

  const { manager } = await initializeDataSource();
  const mine = await findBlockingRequests(manager, userId);
  return {
    ...summary,
    suggestions: suggestRanges({
      chosen: range,
      others,
      // The request being edited does not stand in its own way.
      mine: mine.filter((request) => request.id !== editedRequestId),
      today: currentDay,
      weekendDays: WEEKEND_DAYS,
    }),
  };
}

// For a validator looking at one request: how busy are those days without it.
export async function getRequestCapacity(requestId: string) {
  const { manager } = await initializeDataSource();
  const request = await findExistingRequest(manager, requestId);
  return summarize(request, await findOthersNear(request.userId, request));
}
