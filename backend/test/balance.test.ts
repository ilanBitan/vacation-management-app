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

  it("refuses a range longer than a year, and a validator", async () => {
    expectError(
      await cost(me, "2031-01-01", "2032-01-02"),
      400,
      "RANGE_TOO_LONG",
    );
    expectError(
      await cost(validator, "2031-01-01", "2031-01-02"),
      403,
      "FORBIDDEN",
    );
  });
});
