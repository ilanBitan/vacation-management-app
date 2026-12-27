type Subscriber<Event> = (event: Event) => Promise<void>;

export function createPublisher<Event extends { type: string }>() {
  const subscribers = new Set<Subscriber<Event>>();

  return {
    // Returns a function that removes the subscriber again.
    subscribe(subscriber: Subscriber<Event>) {
      subscribers.add(subscriber);
      return () => {
        subscribers.delete(subscriber);
      };
    },

    // Waits for every subscriber, because Lambda can freeze the process once
    // the response is returned. A failure is logged and never thrown: what the
    // event describes has already happened.
    async publish(event: Event): Promise<void> {
      const results = await Promise.allSettled(
        [...subscribers].map(async (subscriber) => subscriber(event)),
      );
      for (const result of results) {
        if (result.status === "rejected") {
          console.error(`Subscriber failed for ${event.type}`, result.reason);
        }
      }
    },
  };
}
