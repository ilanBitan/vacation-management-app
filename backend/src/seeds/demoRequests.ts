import type { DataSource, EntityManager } from "typeorm";
import { RequestHistory } from "../entities/RequestHistory.js";
import type { User } from "../entities/User.js";
import {
  VacationRequest,
  type VacationStatus,
} from "../entities/VacationRequest.js";
import { findBlockingRequests } from "../repositories/vacationRequestRepository.js";
import { addDays } from "../rules/dates.js";
import { rangesOverlap } from "../rules/vacationRules.js";

type DemoRequest = {
  // A fixed id marks the row as ours, so a second run can recognize it and
  // requests that users created are never changed.
  key: number;
  owner: string;
  // Days after today.
  from: number;
  to: number;
  status: Exclude<VacationStatus, "CANCELLED">;
  reason?: string;
};

// Five people are away 16 days from today.
const demoRequests: readonly DemoRequest[] = [
  { key: 1, owner: "Dana", from: 14, to: 18, status: "APPROVED" },
  { key: 2, owner: "Yossi", from: 15, to: 17, status: "APPROVED" },
  { key: 3, owner: "Amit", from: 16, to: 20, status: "PENDING" },
  { key: 4, owner: "Lior", from: 16, to: 16, status: "APPROVED" },
  { key: 5, owner: "Tamar", from: 16, to: 19, status: "PENDING" },
  { key: 6, owner: "Maya", from: 7, to: 8, status: "PENDING" },
  {
    key: 7,
    owner: "Dana",
    from: 40,
    to: 41,
    status: "PENDING",
    reason: "Family visit",
  },
  { key: 8, owner: "Yossi", from: 30, to: 32, status: "REJECTED" },
  { key: 9, owner: "Lior", from: 45, to: 49, status: "APPROVED" },
  { key: 10, owner: "Tamar", from: 5, to: 6, status: "REJECTED" },
];

export const demoRequestId = (key: number) =>
  `00000000-0000-4000-9000-${String(key).padStart(12, "0")}`;

async function addDemoRequest(
  manager: EntityManager,
  demo: DemoRequest,
  owner: User,
  validator: User,
  todayDate: string,
): Promise<void> {
  const id = demoRequestId(demo.key);
  if (await manager.existsBy(VacationRequest, { id })) {
    return;
  }

  const range = {
    startDate: addDays(todayDate, demo.from),
    endDate: addDays(todayDate, demo.to),
  };
  // A request the user made for these days wins over the demo one.
  const blocking = await findBlockingRequests(manager, owner.id);
  if (
    demo.status !== "REJECTED" &&
    blocking.some((existing) => rangesOverlap(existing, range))
  ) {
    return;
  }

  const decided = demo.status !== "PENDING";
  const decidedAt = new Date();
  // A minute earlier, so the timeline has a clear order.
  const createdAt = new Date(decidedAt.getTime() - 60_000);
  await manager.insert(VacationRequest, {
    id,
    userId: owner.id,
    ...range,
    reason: demo.reason ?? null,
    status: demo.status,
    decisionComment:
      demo.status === "REJECTED" ? "The team is busy that week" : null,
    decidedBy: decided ? validator.id : null,
    decidedAt: decided ? decidedAt : null,
    createdAt,
  });
  await manager.insert(RequestHistory, {
    requestId: id,
    actorId: owner.id,
    action: "CREATED",
    details: range,
    createdAt,
  });
  if (decided) {
    await manager.insert(RequestHistory, {
      requestId: id,
      actorId: validator.id,
      action: demo.status,
      details: range,
      createdAt: decidedAt,
    });
  }
}

export async function seedDemoRequests(
  dataSource: DataSource,
  users: readonly User[],
  todayDate: string,
): Promise<void> {
  const validator = users.find((user) => user.role === "VALIDATOR")!;
  await dataSource.transaction(async (manager) => {
    for (const demo of demoRequests) {
      const owner = users.find((user) => user.name === demo.owner)!;
      await addDemoRequest(manager, demo, owner, validator, todayDate);
    }
  });
}
