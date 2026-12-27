import { beforeEach, describe, expect, it } from "vitest";
import type { User } from "../src/entities/User.js";
import { send } from "./http.js";
import {
  addRequest,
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

pretendTodayIs("2030-12-01");

beforeEach(async () => {
  owner = await addUser("owner", "REQUESTER");
  other = await addUser("other", "REQUESTER");
  validator = await addUser("validator", "VALIDATOR");
});

type Body = {
  entries: {
    action: string;
    actor: { id: string; name: string };
    createdAt: string;
    details: object;
  }[];
};

const history = (id: string, user: User) =>
  send(`/requests/${id}/history`, "GET", { cookie: cookieFor(user) });

const dates = (startDate: string, endDate: string) => ({ startDate, endDate });

async function createEditAndApprove(): Promise<string> {
  const created = await send("/requests", "POST", {
    cookie: cookieFor(owner),
    body: JSON.stringify(dates("2031-03-10", "2031-03-12")),
  });
  const { id } = json<{ request: { id: string } }>(created).request;
  await send(`/requests/${id}`, "PUT", {
    cookie: cookieFor(owner),
    body: JSON.stringify({
      ...dates("2031-03-11", "2031-03-13"),
      reason: "secret",
    }),
  });
  await send(`/requests/${id}/approve`, "POST", {
    cookie: cookieFor(validator),
    body: JSON.stringify(dates("2031-03-11", "2031-03-13")),
  });
  return id;
}

describe("GET /requests/:id/history", () => {
  it("lists who did what, in order, with the date changes", async () => {
    const id = await createEditAndApprove();

    const response = await history(id, owner);
    const { entries } = json<Body>(response);
    expect(entries.map((e) => [e.action, e.actor])).toEqual([
      ["CREATED", { id: owner.id, name: "owner" }],
      ["UPDATED", { id: owner.id, name: "owner" }],
      ["APPROVED", { id: validator.id, name: "validator" }],
    ]);
    expect(entries[1]!.details).toEqual({
      from: dates("2031-03-10", "2031-03-12"),
      to: dates("2031-03-11", "2031-03-13"),
      reasonChanged: true,
    });
    expect(Date.parse(entries[0]!.createdAt)).not.toBeNaN();
    // Nothing private about the actor or the request leaks out.
    expect(response.body).not.toContain("secret");
    expect(response.body).not.toContain("@example.com");
  });

  it("is open to the owner and to validators", async () => {
    const request = await addRequest(owner, "2031-04-01", "2031-04-02");

    expect((await history(request.id, owner)).statusCode).toBe(200);
    expect((await history(request.id, validator)).statusCode).toBe(200);
  });

  it("is refused to another requester and without a login", async () => {
    const request = await addRequest(owner, "2031-04-01", "2031-04-02");

    expectError(await history(request.id, other), 403, "FORBIDDEN");
    expectError(
      await send(`/requests/${request.id}/history`, "GET"),
      401,
      "UNAUTHORIZED",
    );
  });

  it("is 404 for an unknown or malformed id", async () => {
    expectError(await history(owner.id, validator), 404, "NOT_FOUND");
    expectError(await history("nope", validator), 404, "NOT_FOUND");
  });
});
