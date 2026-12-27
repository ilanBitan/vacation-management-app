import { afterEach, describe, expect, it, vi } from "vitest";
import { createPublisher } from "../src/events/publisher.js";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("createPublisher", () => {
  it("waits for every subscriber", async () => {
    const publisher = createPublisher<{ type: string }>();
    const done: string[] = [];
    publisher.subscribe(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      done.push("slow");
    });
    publisher.subscribe(() => Promise.resolve(void done.push("fast")));

    await publisher.publish({ type: "Test" });
    expect(done).toEqual(["fast", "slow"]);
  });

  it("logs a failing subscriber and still runs the others", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const publisher = createPublisher<{ type: string }>();
    const failure = new Error("broken");
    const seen: string[] = [];
    publisher.subscribe(() => {
      throw failure;
    });
    publisher.subscribe((event) => Promise.resolve(void seen.push(event.type)));

    await expect(publisher.publish({ type: "Test" })).resolves.toBeUndefined();
    expect(seen).toEqual(["Test"]);
    expect(log).toHaveBeenCalledWith("Subscriber failed for Test", failure);
  });
});
