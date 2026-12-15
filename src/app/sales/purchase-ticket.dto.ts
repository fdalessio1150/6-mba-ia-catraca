import type { Buyer, TicketStatus } from '@/app/sales/ticket.js';

/** The card number is already valid (R06): it goes to the gateway and nowhere else. */
export type PurchaseTicketInput = Readonly<{
  eventId: string;
  cardNumber: string;
  buyer: Buyer;
  /** The signal of the request: if its deadline ended, the transaction is undone instead of confirmed. */
  signal?: AbortSignal | undefined;
}>;

export type PurchaseTicketOutput = Readonly<{ ticketId: string; code: string; status: TicketStatus }>;
