import { beforeEach, describe, expect, it } from "vitest";
import type { User } from "../src/entities/User.js";
import { send } from "./http.js";
import {
  addRequest,
  addUser,
  cookieFor,
  daysFromToday,
  expectError,
  json,
  pretendTodayIs,
  useTestDatabase,
} from "./fixtures.js";

useTestDatabase();

let me: User;
let dana: User;
let yossi: User;
let validator: User;

beforeEach(async () => {
  me = await addUser("me", "REQUESTER");
  dana = await addUser("dana", "REQUESTER");
  yossi = await addUser("yossi", "REQUESTER");
  validator = await addUser("validator", "VALIDATOR");
});

type Body = {
  away: number;
  limit: number;
  warning: boolean;
  suggestions: { startDate: string; endDate: string; away: number }[];
};

const day = (offset: number) => daysFromToday(30 + offset);

const capacity = (user: User, query: Record<string, string> = {}) =>
  send("/capacity", "GET", {
    cookie: cookieFor(user),
    query: { from: day(0), to: day(2), ...query },
  });

describe("GET /capacity", () => {
  it("counts pending and approved teammates, but not me", async () => {
    await addRequest(me, day(0), day(2), "APPROVED");
    await addRequest(dana, day(0), day(0), "PENDING");

    const body = json<Body>(await capacity(me));
    expect(body).toEqual({
      away: 1,
      limit: 2,
      warning: false,
      suggestions: [],
    });
  });

  it("ignores rejected and cancelled requests", async () => {
    await addRequest(dana, day(0), day(2), "REJECTED");
    await addRequest(yossi, day(0), day(2), "CANCELLED");

    expect(json<Body>(await capacity(me)).away).toBe(0);
  });

  it("warns at the limit and suggests quieter dates", async () => {
    await addRequest(dana, day(0), day(2), "APPROVED");
    await addRequest(yossi, day(1), day(1), "PENDING");

    const body = json<Body>(await capacity(me));
    expect(body).toMatchObject({ away: 2, warning: true });
    // One person away is already quieter than two.
    expect(body.suggestions).toHaveLength(3);
    expect(body.suggestions.every((found) => found.away < 2)).toBe(true);
  });

  describe("on fixed weekdays", () => {
    pretendTodayIs("2030-12-01");

    it("does not suggest Friday or Saturday for a working day", async () => {
      // Monday 10 March 2031, so 8 March is a Saturday.
      await addRequest(dana, "2031-03-10", "2031-03-10");
      await addRequest(yossi, "2031-03-10", "2031-03-10");

      const body = json<Body>(
        await capacity(me, { from: "2031-03-10", to: "2031-03-10" }),
      );
      expect(body.suggestions.map((found) => found.startDate)).toEqual([
        "2031-03-09",
        "2031-03-11",
        "2031-03-12",
      ]);
    });
  });

  it("does not let the edited request block a suggestion", async () => {
    const own = await addRequest(me, day(-14), day(16));
    await addRequest(dana, day(0), day(2));
    await addRequest(yossi, day(0), day(2));

    expect(json<Body>(await capacity(me)).suggestions).toEqual([]);
    expect(
      json<Body>(await capacity(me, { requestId: own.id })).suggestions,
    ).toHaveLength(3);
  });

  it("refuses bad input", async () => {
    expectError(await capacity(me, { to: day(-1) }), 400, "END_BEFORE_START");
    expectError(await capacity(me, { from: "soon" }), 400, "INVALID_DATE");
    expectError(await capacity(me, { requestId: "1" }), 400, "INVALID_INPUT");
  });

  it("is only for a logged in requester", async () => {
    expectError(await capacity(validator), 403, "FORBIDDEN");
    expectError(await send("/capacity", "GET"), 401, "UNAUTHORIZED");
  });
});

describe("GET /requests/:id/capacity", () => {
  const forRequest = (id: string, user: User) =>
    send(`/requests/${id}/capacity`, "GET", { cookie: cookieFor(user) });

  it("tells the validator how many others are away", async () => {
    const request = await addRequest(me, day(0), day(2));
    await addRequest(dana, day(2), day(4), "APPROVED");
    await addRequest(yossi, day(2), day(2));

    expect(json(await forRequest(request.id, validator))).toEqual({
      away: 2,
      limit: 2,
      warning: true,
    });
  });

  it("does not stop the validator from approving a full day", async () => {
    const request = await addRequest(me, day(0), day(2));
    await addRequest(dana, day(0), day(2), "APPROVED");
    await addRequest(yossi, day(0), day(2), "APPROVED");

    const response = await send(`/requests/${request.id}/approve`, "POST", {
      cookie: cookieFor(validator),
      body: JSON.stringify({ startDate: day(0), endDate: day(2) }),
    });
    expect(response.statusCode).toBe(200);
  });

  it("is refused to a requester, and 404 for an unknown request", async () => {
    const request = await addRequest(me, day(0), day(2));

    expectError(await forRequest(request.id, me), 403, "FORBIDDEN");
    expectError(await forRequest(me.id, validator), 404, "NOT_FOUND");
  });
});
