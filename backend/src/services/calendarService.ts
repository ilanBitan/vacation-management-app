import { initializeDataSource } from "../data-source.js";
import type { User } from "../entities/User.js";
import { findRequestsInRange } from "../repositories/vacationRequestRepository.js";
import { assertCalendarRange, canSeeReason } from "../rules/calendarRules.js";
import { countDays } from "../rules/dates.js";
import type { DateRange } from "../rules/vacationRules.js";

export async function getCalendar(viewer: User, range: DateRange) {
  assertCalendarRange(range);
  const dataSource = await initializeDataSource();
  const requests = await findRequestsInRange(dataSource.manager, range);

  return requests.map((request) => ({
    id: request.id,
    employee: { id: request.userId, name: request.user.name },
    startDate: request.startDate,
    endDate: request.endDate,
    days: countDays(request),
    status: request.status,
    ...(canSeeReason(viewer, request.userId) ? { reason: request.reason } : {}),
  }));
}
