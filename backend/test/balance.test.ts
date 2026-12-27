import { beforeEach, describe, expect, it } from "vitest";
import { getDataSource } from "../src/data-source.js";
import { User } from "../src/entities/User.js";
import type { Balance } from "../src/rules/balanceRules.js";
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

const saveUser = (user: User) => getDataSource().getRepository(User).save(user);

let me: User;
let other: User;
let validator: User;

beforeEach(async () => {
  me = await addUser("me", "REQUESTER");
  other = await addUser("other", "REQUESTER");
  validator = await addUser("validator", "VALIDATOR");
});

type Cost = {
  years: {
    year: number;
    days: number;
    remaining: number;
    overBalance: boolean;
  }[];
};

const balances = (user: User) =>
  send("/balance", "GET", { cookie: cookieFor(user) });

const cost = (user: User, from: string, to: string, requestId?: string) =>
  send("/balance/cost", "GET", {
    cookie: cookieFor(user),
    query: { from, to, ...(requestId ? { requestId } : {}) },
  });

describe("GET /balance", () => {
  const thisYear = Number(daysFromToday(0).slice(0, 4));

  it("shows this year and the next for a new user", async () => {
    const body = json<{ balances: Balance[] }>(await balances(me));
    expect(body.balances).toEqual(
      [thisYear, thisYear + 1].map((year) => ({
        year,
        allowance: 20,
        used: 0,
        pending: 0,
        remaining: 20,
      })),
    );
  });

  it("splits a request over the new year, counting only mine", async () => {
    // Far ahead, so the years do not depend on when the test runs.
    await addRequest(me, "2030-12-29", "2031-01-02", "APPROVED");
    await addRequest(other, "2031-02-02", "2031-02-06", "APPROVED");

    const body = json<{ balances: Balance[] }>(await balances(me));
    expect(body.balances.find((b) => b.year === 2030)).toMatchObject({
      used: 3,
      remaining: 17,
    });
    expect(body.balances.find((b) => b.year === 2031)).toMatchObject({
      used: 2,
      remaining: 18,
    });
  });

  it("is only for a logged in requester", async () => {
    expectError(await balances(validator), 403, "FORBIDDEN");
    expectError(await send("/balance", "GET"), 401, "UNAUTHORIZED");
  });
});

describe("GET /balance/cost", () => {
  pretendTodayIs("2030-12-01");

  it("is not over the balance when it uses it up exactly", async () => {
    me.annualAllowance = 5;
    await saveUser(me);

    expect(
      json<Cost>(await cost(me, "2031-01-05", "2031-01-09")).years,
    ).toEqual([{ year: 2031, days: 5, remaining: 5, overBalance: false }]);
    expect(
      json<Cost>(await cost(me, "2031-01-05", "2031-01-12")).years,
    ).toEqual([{ year: 2031, days: 6, remaining: 5, overBalance: true }]);
  });

  it("warns but still lets the request be saved", async () => {
    me.annualAllowance = 0;
    await saveUser(me);
    const from = daysFromToday(10);
    const to = daysFromToday(20);

    expect(json<Cost>(await cost(me, from, to)).years[0]!.overBalance).toBe(
      true,
    );
    const created = await send("/requests", "POST", {
      cookie: cookieFor(me),
      body: JSON.stringify({ startDate: from, endDate: to }),
    });
    expect(created.statusCode).toBe(201);
  });

  it("gives back the days of the request being edited", async () => {
    const own = await addRequest(me, "2031-01-05", "2031-01-09");

    const without = json<Cost>(
      await cost(me, "2031-01-05", "2031-01-06", own.id),
    );
    expect(without.years[0]!.remaining).toBe(20);
    const withIt = json<Cost>(await cost(me, "2031-01-12", "2031-01-13"));
    expect(withIt.years[0]!.remaining).toBe(15);
  });

  it("is only for a requester", async () => {
    expectError(
      await cost(validator, "2031-01-01", "2031-01-02"),
      403,
      "FORBIDDEN",
    );
  });
});

describe("GET /requests/:id/balance", () => {
  const forRequest = (id: string, user: User = validator) =>
    send(`/requests/${id}/balance`, "GET", { cookie: cookieFor(user) });

  const years = async (id: string) => {
    const response = await forRequest(id);
    expect(response.statusCode).toBe(200);
    return json<{ years: unknown }>(response).years;
  };

  async function allow(days: number) {
    me.annualAllowance = days;
    await saveUser(me);
  }

  // 2031-01-05 is a Sunday, so this is five working days.
  const addFiveDays = () => addRequest(me, "2031-01-05", "2031-01-09");

  it.each([
    ["enough days", 20, 15],
    ["exactly zero left", 5, 0],
    ["below zero", 3, -2],
  ])("shows %s", async (_name, allowance, left) => {
    await allow(allowance);
    const request = await addFiveDays();

    expect(await years(request.id)).toEqual([
      { year: 2031, days: 5, available: allowance, left },
    ]);
  });

  it.each(["PENDING", "APPROVED"] as const)(
    "does not count a %s request twice, and counts only its owner's others",
    async (status) => {
      const request = await addRequest(me, "2031-01-05", "2031-01-09", status);
      await addRequest(me, "2031-02-02", "2031-02-03", "APPROVED");
      await addRequest(me, "2031-03-02", "2031-03-02", "PENDING");
      await addRequest(me, "2031-04-06", "2031-04-10", "REJECTED");
      await addRequest(other, "2031-05-04", "2031-05-08", "APPROVED");

      expect(await years(request.id)).toEqual([
        { year: 2031, days: 5, available: 17, left: 12 },
      ]);
    },
  );

  it("splits a request across two years", async () => {
    await addRequest(me, "2030-06-02", "2030-06-02", "APPROVED");
    const request = await addRequest(me, "2030-12-29", "2031-01-02");

    expect(await years(request.id)).toEqual([
      { year: 2030, days: 3, available: 19, left: 16 },
      { year: 2031, days: 2, available: 20, left: 18 },
    ]);
  });

  it("takes nothing for a weekend", async () => {
    const request = await addRequest(me, "2031-01-10", "2031-01-11");

    expect(await years(request.id)).toEqual([
      { year: 2031, days: 0, available: 20, left: 20 },
    ]);
  });

  it("is refused to a requester, also the owner, and without a login", async () => {
    const request = await addFiveDays();

    expectError(await forRequest(request.id, me), 403, "FORBIDDEN");
    expectError(await forRequest(request.id, other), 403, "FORBIDDEN");
    expectError(
      await send(`/requests/${request.id}/balance`, "GET"),
      401,
      "UNAUTHORIZED",
    );
  });

  it("is 404 for an unknown or invalid id", async () => {
    expectError(await forRequest(me.id), 404, "NOT_FOUND");
    expectError(await forRequest("not-an-id"), 404, "NOT_FOUND");
  });
});
