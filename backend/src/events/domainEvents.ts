// Facts about something that has already happened and is already saved.
export type DomainEvent = {
  type: "RequestCreated" | "RequestApproved" | "RequestRejected";
  requestId: string;
  ownerId: string;
  startDate: string;
  endDate: string;
};
