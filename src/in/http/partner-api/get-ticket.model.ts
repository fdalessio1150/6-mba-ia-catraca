import type { GetTicketOutput } from '@/app/sales/get-ticket.dto.js';

/** What the partner receives of a ticket, and no field more (A7 of the spec of F04). */
export type TicketResponse = Readonly<{
  ticketId: string;
  code: string;
  eventId: string;
  status: string;
  checkedIn: boolean;
}>;

export function ticketResponse({ ticketId, code, eventId, status, checkedIn }: GetTicketOutput): TicketResponse {
  return { ticketId, code, eventId, status, checkedIn };
}
