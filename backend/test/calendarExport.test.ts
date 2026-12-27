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
  useTestDatabase,
} from "./fixtures.js";

useTestDatabase();

let owner: User;
let other: User;
let validator: User;

beforeEach(async () => {
  owner = await addUser("owner", "REQUESTER");
  other = await addUser("other", "REQUESTER");
  validator = await addUser("validator", "VALIDATOR");
});

async function approvedRequest(): Promise<string> {
  const { id } = await addRequest(
    owner,
    "2031-03-10",
    "2031-03-12",
    "APPROVED",
    "private reason",
  );
  await getDataSource()
    .getRepository(VacationRequest)
    .update(id, { decidedAt: new Date("2031-01-02T03:04:05Z") });
  return id;
}

const download = (id: string, user: User) =>
  send(`/requests/${id}/ics`, "GET", { cookie: cookieFor(user) });

describe("GET /requests/:id/ics", () => {
  it("returns the file itself, not JSON, without the reason", async () => {
    const response = await download(await approvedRequest(), owner);

    expect(response.statusCode).toBe(200);
    expect(response.headers).toMatchObject({
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="vacation-2031-03-10.ics"',
    });
    expect(response.body!.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(response.body).toContain("SUMMARY:Vacation: owner\r\n");
    expect(response.body).not.toContain("private reason");
  });

  it("is the same file every time, also for a validator", async () => {
    const id = await approvedRequest();

    expect((await download(id, validator)).body).toBe(
      (await download(id, owner)).body,
    );
  });

  it.each(["PENDING", "REJECTED", "CANCELLED"] as const)(
    "is refused for a %s request",
    async (status) => {
      const request = await addRequest(
        owner,
        "2031-03-10",
        "2031-03-12",
        status,
      );
      expectError(await download(request.id, owner), 409, "NOT_APPROVED");
    },
  );

  it("is refused to another requester and without a login", async () => {
    const id = await approvedRequest();

    expectError(await download(id, other), 403, "FORBIDDEN");
    expectError(await send(`/requests/${id}/ics`, "GET"), 401, "UNAUTHORIZED");
    expectError(await download(owner.id, owner), 404, "NOT_FOUND");
  });
});
