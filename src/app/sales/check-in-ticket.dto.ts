import type { CheckInOutcome } from '@/app/sales/check-in.js';

export type CheckInTicketInput = Readonly<{
  eventId: string;
  organizerId: string;
  /** As it was typed: the use case converts it (A6 of the spec of F06). */
  code: string;
  /** The signal of the request: if its deadline ended, the transaction is undone instead of confirmed. */
  signal?: AbortSignal | undefined;
}>;

/** `ticketId` only when a ticket with the code was found in the event, for the log and the page after the check-in. */
export type CheckInTicketOutput = Readonly<{ outcome: CheckInOutcome; ticketId?: string }>;
