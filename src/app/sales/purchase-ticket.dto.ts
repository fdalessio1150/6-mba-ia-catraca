import type { Buyer, TicketStatus } from '@/app/sales/ticket.js';

/** The card number is already valid (R06): it goes to the gateway and nowhere else. */
export type PurchaseTicketInput = Readonly<{ eventId: string; cardNumber: string; buyer: Buyer }>;

export type PurchaseTicketOutput = Readonly<{ ticketId: string; code: string; status: TicketStatus }>;
