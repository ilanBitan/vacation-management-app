import type { DomainEvent } from "./domainEvents.js";
import { createNotifications } from "./notificationSubscriber.js";
import { createPublisher } from "./publisher.js";

export const domainEvents = createPublisher<DomainEvent>();
domainEvents.subscribe(createNotifications);
