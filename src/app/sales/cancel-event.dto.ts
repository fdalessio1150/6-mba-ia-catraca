export type CancelEventInput = Readonly<{
  eventId: string;
  organizerId: string;
  /** The signal of the request: if its deadline ended, the transaction is undone instead of confirmed. */
  signal?: AbortSignal | undefined;
}>;

/** `cancelled` is `false` for an event that was already cancelled, when nothing changes. The others count tickets. */
export type CancelEventOutput = Readonly<{ cancelled: boolean; refunded: number; cancelledTickets: number }>;
