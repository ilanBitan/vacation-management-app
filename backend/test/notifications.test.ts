import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDataSource } from "../src/data-source.js";
import { Notification } from "../src/entities/Notification.js";
import type { User } from "../src/entities/User.js";
import { VacationRequest } from "../src/entities/VacationRequest.js";
import { domainEvents } from "../src/events/index.js";
import { send } from "./http.js";
import {
  addUser,
  cookieFor,
  expectError,
  json,
  useTestDatabase,
  pretendTodayIs,
} from "./fixtures.js";

useTestDatabase();

let owner: User;
let other: User;
let validator: User;
let second: User;

pretendTodayIs("2030-12-01");

beforeEach(async () => {
  owner = await addUser("owner", "REQUESTER");
  other = await addUser("other", "REQUESTER");
  validator = await addUser("validator", "VALIDATOR");
  second = await addUser("second", "VALIDATOR");
});

afterEach(() => {
  vi.restoreAllMocks();
});

type Body = {
  items: { id: string; message: string; readAt: string | null }[];
  unreadCount: number;
};

const create = () =>
  send("/requests", "POST", {
    cookie: cookieFor(owner),
    body: JSON.stringify({ startDate: "2031-03-10", endDate: "2031-03-12" }),
  });

async function createdId(): Promise<string> {
  return json<{ request: { id: string } }>(await create()).request.id;
}

const inbox = async (user: User) =>
  json<Body>(await send("/notifications", "GET", { cookie: cookieFor(user) }));

const post = (path: string, user: User) =>
  send(path, "POST", { cookie: cookieFor(user) });

const rows = () => getDataSource().getRepository(Notification).find();

describe("notifications from domain events", () => {
  it("tells every validator about a new request, and nobody else", async () => {
    await createdId();

    for (const user of [validator, second]) {
      const { items, unreadCount } = await inbox(user);
      expect(unreadCount).toBe(1);
      expect(items[0]!.message).toBe(
        "owner requested vacation: 10/03/2031 to 12/03/2031",
      );
    }
    expect(await rows()).toHaveLength(2);
  });

  it.each([
    ["approve", "approved"],
    ["reject", "rejected"],
  ])("tells only the owner after %s", async (action, word) => {
    const id = await createdId();
    await send(`/requests/${id}/${action}`, "POST", {
      cookie: cookieFor(validator),
      body: JSON.stringify({
        startDate: "2031-03-10",
        endDate: "2031-03-12",
        comment: "no cover",
      }),
    });

    const { items } = await inbox(owner);
    expect(items.map((item) => item.message)).toEqual([
      `Your vacation request for 10/03/2031 to 12/03/2031 was ${word}`,
    ]);
    expect((await inbox(other)).items).toEqual([]);
  });

  it("sends nothing when the change is refused", async () => {
    await createdId();
    expectError(await create(), 409, "OVERLAP");

    expect(await rows()).toHaveLength(2);
  });

  it("publishes only after the request is committed", async () => {
    let visible = false;
    const stop = domainEvents.subscribe(async ({ requestId }) => {
      // A separate connection sees the row only once it is committed.
      visible = await getDataSource()
        .getRepository(VacationRequest)
        .existsBy({ id: requestId });
    });
    await createdId();
    stop();

    expect(visible).toBe(true);
  });

  it("does not fail the request when a subscriber fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const stop = domainEvents.subscribe(() =>
      Promise.reject(new Error("broken")),
    );
    const response = await create();
    stop();

    expect(response.statusCode).toBe(201);
    expect(await getDataSource().getRepository(VacationRequest).count()).toBe(
      1,
    );
    expect(await rows()).toHaveLength(2);
    expect(log).toHaveBeenCalledOnce();
  });
});

describe("reading notifications", () => {
  it("marks one as read and keeps the others unread", async () => {
    await createdId();
    const [mine] = (await inbox(validator)).items;

    const response = await post(`/notifications/${mine!.id}/read`, validator);

    expect(response.statusCode).toBe(200);
    expect((await inbox(validator)).unreadCount).toBe(0);
    expect((await inbox(second)).unreadCount).toBe(1);
  });

  it("refuses another user's notification and leaves it unread", async () => {
    await createdId();
    const [theirs] = (await inbox(validator)).items;

    expectError(
      await post(`/notifications/${theirs!.id}/read`, second),
      403,
      "NOT_OWNER",
    );
    expect((await inbox(validator)).unreadCount).toBe(1);
  });

  it("marks all of mine as read, and only mine", async () => {
    await createdId();

    await post("/notifications/read-all", validator);

    expect((await inbox(validator)).unreadCount).toBe(0);
    expect((await inbox(second)).unreadCount).toBe(1);
  });

  it("is 404 for an unknown id and 401 without a login", async () => {
    expectError(
      await post(`/notifications/${owner.id}/read`, validator),
      404,
      "NOT_FOUND",
    );
    expectError(await send("/notifications", "GET"), 401, "UNAUTHORIZED");
  });
});
