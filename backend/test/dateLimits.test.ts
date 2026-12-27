import { beforeEach, describe, expect, it } from "vitest";
import { getDataSource } from "../src/data-source.js";
import type { User } from "../src/entities/User.js";
import { VacationRequest } from "../src/entities/VacationRequest.js";
import { send } from "./http.js";
import {
  addRequest,
  addUser,
  cookieFor,
  expectError,
  pretendTodayIs,
  useTestDatabase,
} from "./fixtures.js";

useTestDatabase();
// So the latest allowed end date is 2032-06-15.
pretendTodayIs("2030-06-15");

let me: User;

beforeEach(async () => {
  me = await addUser("me", "REQUESTER");
});

const body = (startDate: string, endDate: string) => ({
  cookie: cookieFor(me),
  body: JSON.stringify({ startDate, endDate }),
});

const lookup = (path: string) => (from: string, to: string) =>
  send(path, "GET", { cookie: cookieFor(me), query: { from, to } });

const endpoints = [
  {
    name: "POST /requests",
    success: 201,
    call: (from: string, to: string) =>
      send("/requests", "POST", body(from, to)),
  },
  {
    name: "PUT /requests/:id",
    success: 200,
    call: async (from: string, to: string) => {
      const own = await addRequest(me, "2030-07-01", "2030-07-02");
      return send(`/requests/${own.id}`, "PUT", body(from, to));
    },
  },
  { name: "GET /capacity", success: 200, call: lookup("/capacity") },
  { name: "GET /balance/cost", success: 200, call: lookup("/balance/cost") },
];

describe.each(endpoints)("date limits on $name", ({ success, call }) => {
  it.each([
    ["366 days", "2031-06-15", "2032-06-14"],
    ["an end two years from today", "2032-06-15", "2032-06-15"],
  ])("allows exactly %s", async (_name, from, to) => {
    expect((await call(from, to)).statusCode).toBe(success);
  });

  it.each([
    ["VACATION_TOO_LONG", "2031-06-14", "2032-06-14"],
    ["END_TOO_FAR", "2032-06-16", "2032-06-16"],
    ["END_TOO_FAR", "9999-12-31", "9999-12-31"],
    ["VACATION_TOO_LONG", "2030-07-01", "9999-12-31"],
  ])("answers 400 %s quickly for %s to %s", async (code, from, to) => {
    const startedAt = performance.now();
    expectError(await call(from, to), 400, code);
    expect(performance.now() - startedAt).toBeLessThan(1000);

    const rows = await getDataSource().getRepository(VacationRequest).find();
    expect(rows.filter((row) => row.endDate > "2030-07-02")).toEqual([]);
  });
});

describe.each(["/capacity", "/balance/cost"])(
  "a range starting in year 0001 on %s",
  (path) => {
    it("is refused quickly when it is too long", async () => {
      const startedAt = performance.now();
      expectError(
        await lookup(path)("0001-01-01", "2030-07-01"),
        400,
        "VACATION_TOO_LONG",
      );
      expect(performance.now() - startedAt).toBeLessThan(1000);
    });

    it("does not fail when it is short", async () => {
      const response = await lookup(path)("0001-01-01", "0001-01-02");
      expect(response.statusCode).toBe(200);
    });
  },
);
